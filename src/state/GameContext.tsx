"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { Connection, PublicKey } from "@solana/web3.js";
import { buildMemoTransaction, MEMO_PROGRAM_ID } from "../lib/solana/memo";
import { v4 as uuidv4 } from "uuid";
import {
  T3Envelope,
  encodeCreate,
  encodeJoin,
  encodeMove,
  parseMemo,
  buildBoardFromActions,
  computeWinner,
  Mark,
  Cell,
  // PUBLIC_INTERFACE
  chooseAIMove,
} from "../utils/t3";

type GameStatus = "idle" | "waiting" | "active" | "x_won" | "o_won" | "draw";
export type GameMode = "multiplayer" | "computer";

export type GameSnapshot = {
  id: string | null;
  creator: string | null;
  joiner: string | null;
  you: string | null;
  role: Mark | null; // role of current user in this game
  board: Cell[];
  actions: T3Envelope[];
  status: GameStatus;
  turn: Mark;
  mode: GameMode;
  error?: string | null;
};

type GameContextShape = {
  state: GameSnapshot;
  // PUBLIC_INTERFACE
  createGame: () => Promise<string>;
  // PUBLIC_INTERFACE
  joinGame: (gameId: string) => Promise<void>;
  // PUBLIC_INTERFACE
  makeMove: (index: number) => Promise<void>;
  // PUBLIC_INTERFACE
  leaveGame: () => void;
  // PUBLIC_INTERFACE
  setMode: (mode: GameMode) => void;
  // PUBLIC_INTERFACE
  startVsComputer: () => Promise<string>;
};

const GameContext = createContext<GameContextShape | undefined>(undefined);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const { connection } = useConnection();
  const { sendTransaction, publicKey, connected } = useWallet();

  const [mode, setModeState] = useState<GameMode>("multiplayer");

  const [actions, setActions] = useState<T3Envelope[]>([]);
  const [gameId, setGameId] = useState<string | null>(null);
  const [creator, setCreator] = useState<string | null>(null);
  const [joiner, setJoiner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // For vs-computer, assign the user's role; default to X
  const [localRole] = useState<Mark>("X");
  const AI_LABEL = "AI";

  const logsSubId = useRef<number | null>(null);

  // Recompute board and status when actions change
  const derived = useMemo(() => {
    const filtered = actions.map((e) => e.action);
    const { board, turn } = buildBoardFromActions(filtered);
    const { winner, isFull } = computeWinner(board);

    let status: GameStatus = "idle";
    if (gameId) {
      // For multiplayer, wait for joiner. For computer, game is immediately active (we auto-join as AI).
      status = mode === "multiplayer" ? (creator && joiner ? "active" : "waiting") : "active";
      if (winner === "X") status = "x_won";
      else if (winner === "O") status = "o_won";
      else if (isFull && !winner) status = "draw";
    }

    return { board, turn, status };
  }, [actions, creator, joiner, gameId, mode]);

  const role: Mark | null = useMemo(() => {
    if (mode === "computer") return localRole;
    if (!publicKey || !creator) return null;
    const you = publicKey.toBase58();
    if (you === creator) return "X";
    if (you === joiner) return "O";
    return null;
  }, [publicKey, creator, joiner, mode, localRole]);

  // Subscribe to Memo program logs and aggregate memos for our current game (now for both modes)
  useEffect(() => {
    if (!connection) return;

    // Always clean up any prior subscription
    if (logsSubId.current != null) {
      connection.removeOnLogsListener(logsSubId.current).catch(() => {});
      logsSubId.current = null;
    }

    if (!gameId) return;

    const sub = connection.onLogs(
      MEMO_PROGRAM_ID,
      async (log, ctx) => {
        const { logs, signature } = log;
        const slot = ctx?.slot;

        for (const l of logs) {
          const memoCandidate = extractMemoFromLogLine(l);
          if (!memoCandidate) continue;
          const parsed = parseMemo(memoCandidate);
          if (!parsed) continue;

          if (parsed.action.gameId !== gameId) continue;

          setActions((prev) => {
            const exists = prev.find((p) => p.signature === signature && signature);
            if (exists) return prev;

            const enriched: T3Envelope = {
              ...parsed,
              signature,
              slot,
            };

            if (parsed.action.kind === "create") {
              setCreator(parsed.action.creator);
            } else if (parsed.action.kind === "join") {
              setJoiner(parsed.action.joiner);
            }

            return [...prev, enriched].sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0));
          });
        }
      },
      "confirmed"
    );

    logsSubId.current = sub;

    return () => {
      if (logsSubId.current != null) {
        connection.removeOnLogsListener(logsSubId.current).catch(() => {});
        logsSubId.current = null;
      }
    };
  }, [connection, gameId]);

  // Helper to submit memo
  const submitMemo = useCallback(
    async (memo: string) => {
      // Ensure wallet connectivity
      if (!connected || !publicKey) {
        throw new Error("Wallet not connected");
      }

      // Build memo tx and ensure it has required fields for reliability across wallets
      const tx = buildMemoTransaction(memo);

      try {
        // Explicitly set fee payer and a recent blockhash to avoid adapter inconsistencies
        tx.feePayer = publicKey;
        const { blockhash } = await connection.getLatestBlockhash("confirmed");
        tx.recentBlockhash = blockhash;
      } catch (prepErr) {
        // If we cannot fetch a blockhash, surface a clearer error.
        // Some adapters fetch one internally, but we prefer to fail loudly.
        console.warn("Failed to prepare transaction (blockhash/payer). Proceeding may fail.", prepErr);
      }

      try {
        const sig = await sendTransaction(tx, connection, {
          preflightCommitment: "confirmed",
          // keep defaults for skipPreflight=false; adapter will simulate and provide logs if possible
        });
        return sig;
      } catch (e: unknown) {
        // Capture more details for debugging and user feedback
        // Wallet adapters sometimes wrap errors; we try to extract nested causes/logs if any.
        const details = extractWalletErrorDetails(e);

        const msg =
          details.length > 0
            ? `Failed to send transaction: ${details.join(" ")}`
            : "Failed to send transaction: Unexpected wallet error";

        console.error("sendTransaction failed:", e);
        throw new Error(msg);
      }
    },
    [connected, publicKey, sendTransaction, connection]
  );

  // Multiplayer: create game on-chain
  const createGame = useCallback(async () => {
    if (mode === "computer") {
      // If called while in computer mode, start on-chain vs computer instead.
      return await startComputerOnChain();
    }

    setError(null);
    if (!connected || !publicKey) throw new Error("Connect your wallet to create a game.");
    const id = uuidv4();
    const you = publicKey.toBase58();
    const memo = encodeCreate(id, you);
    const sig = await submitMemo(memo);

    setModeState("multiplayer");
    setGameId(id);
    setCreator(you);
    setJoiner(null);
    setActions((prev) => [
      ...prev,
      { raw: memo, action: { kind: "create", gameId: id, creator: you }, signature: sig },
    ]);
    return id;
  }, [connected, publicKey, submitMemo, mode]);

  // Multiplayer: join a game on-chain
  const joinGame = useCallback(
    async (id: string) => {
      if (mode === "computer") {
        throw new Error("Switch to 'On-chain multiplayer' to join a game ID.");
      }
      setError(null);
      if (!connected || !publicKey) throw new Error("Connect your wallet to join a game.");
      if (!id || id.trim().length < 8) throw new Error("Invalid Game ID.");
      const you = publicKey.toBase58();
      const memo = encodeJoin(id, you);
      const sig = await submitMemo(memo);

      setModeState("multiplayer");
      setGameId(id);
      setJoiner(you);
      setActions((prev) => [
        ...prev,
        { raw: memo, action: { kind: "join", gameId: id, joiner: you }, signature: sig },
      ]);

      // Attempt to discover historical creator by scanning your recent transactions
      void fetchRecentHistory(connection, you, id).then((past) => {
        if (past.creator) setCreator((c) => c ?? past.creator!);
        if (past.actions.length) {
          setActions((prev) => mergeEnvelopes(prev, past.actions));
        }
      });
    },
    [connected, publicKey, submitMemo, connection, mode]
  );

  // Multiplayer: make a move on-chain
  const makeMoveMultiplayer = useCallback(
    async (index: number) => {
      setError(null);
      if (!connected || !publicKey) throw new Error("Connect your wallet to make a move.");
      if (gameId == null) throw new Error("No active game.");
      if (derived.status !== "active") throw new Error("Game is not active.");
      if (role == null) throw new Error("You are not a participant in this game.");
      if (derived.turn !== role) throw new Error("It's not your turn.");
      const currentCell = derived.board[index];
      if (currentCell !== null) throw new Error("Cell is already occupied.");

      const you = publicKey.toBase58();
      const memo = encodeMove(gameId, index, role, you);
      const sig = await submitMemo(memo);

      // Optimistic append; final state will be consistent via logs
      setActions((prev) => [
        ...prev,
        { raw: memo, action: { kind: "move", gameId, index, by: role, player: you }, signature: sig },
      ]);
    },
    [connected, publicKey, gameId, role, submitMemo, derived.status, derived.turn, derived.board]
  );

  // On-chain vs Computer (AI): start game (create + join as AI)
  const startComputerOnChain = useCallback(async () => {
    setError(null);
    if (!connected || !publicKey) throw new Error("Connect your wallet to start vs Computer.");
    const id = uuidv4();
    const you = publicKey.toBase58();

    // Post create
    const createMemo = encodeCreate(id, you);
    const createSig = await submitMemo(createMemo);

    // Post join on behalf of AI (signed by user)
    const joinMemo = encodeJoin(id, AI_LABEL);
    const joinSig = await submitMemo(joinMemo);

    // Initialize game state (on-chain mode)
    setModeState("computer");
    setGameId(id);
    setCreator(you);
    setJoiner(AI_LABEL);
    setActions((prev) => [
      ...prev,
      { raw: createMemo, action: { kind: "create", gameId: id, creator: you }, signature: createSig },
      { raw: joinMemo, action: { kind: "join", gameId: id, joiner: AI_LABEL }, signature: joinSig },
    ]);

    return id;
  }, [connected, publicKey, submitMemo]);

  // On-chain vs Computer (AI): make a move and auto-play AI response (both recorded on-chain)
  const makeMoveVsComputer = useCallback(
    async (index: number) => {
      setError(null);
      if (mode !== "computer") throw new Error("Not in vs-computer mode.");
      if (!connected || !publicKey) throw new Error("Connect your wallet to make a move.");
      if (gameId == null) throw new Error("No active game.");
      if (derived.status !== "active") throw new Error("Game is not active.");
      if (role == null) throw new Error("You have no role in this game.");
      if (derived.turn !== role) throw new Error("It's not your turn.");
      const currentCell = derived.board[index];
      if (currentCell !== null) throw new Error("Cell is already occupied.");

      // 1) Send player's on-chain move
      const you = publicKey.toBase58();
      const playerMemo = encodeMove(gameId, index, role, you);
      const playerSig = await submitMemo(playerMemo);

      // Optimistic append
      setActions((prev) => [
        ...prev,
        { raw: playerMemo, action: { kind: "move", gameId, index, by: role, player: you }, signature: playerSig },
      ]);

      // 2) Compute board after player's move to decide AI response
      const newBoard: Cell[] = derived.board.slice();
      newBoard[index] = role;
      const { winner, isFull } = computeWinner(newBoard);

      if (winner || isFull) {
        return;
      }

      // 3) Schedule AI move with a short delay to feel natural, then submit on-chain as AI
      const aiMark: Mark = role === "X" ? "O" : "X";
      const aiIndex = chooseAIMove(newBoard, aiMark);
      if (aiIndex === -1) return; // no legal moves

      // Build AI memo (signed by the user, but labeled as AI)
      const aiMemo = encodeMove(gameId, aiIndex, aiMark, AI_LABEL);

      await new Promise((r) => setTimeout(r, 350));

      const aiSig = await submitMemo(aiMemo);

      setActions((prev) => [
        ...prev,
        { raw: aiMemo, action: { kind: "move", gameId, index: aiIndex, by: aiMark, player: AI_LABEL }, signature: aiSig },
      ]);
    },
    [mode, gameId, derived.board, derived.status, derived.turn, role, publicKey, connected, submitMemo]
  );

  const makeMove = useCallback(
    async (index: number) => {
      if (mode === "computer") {
        try {
          await makeMoveVsComputer(index);
        } catch (e: unknown) {
          setError(getErrorMessage(e, "Failed to make move"));
          throw e;
        }
        return;
      }
      try {
        await makeMoveMultiplayer(index);
      } catch (e: unknown) {
        setError(getErrorMessage(e, "Failed to make move"));
        throw e;
      }
    },
    [mode, makeMoveVsComputer, makeMoveMultiplayer]
  );

  const leaveGame = useCallback(() => {
    setGameId(null);
    setCreator(null);
    setJoiner(null);
    setActions([]);
    setError(null);
    if (logsSubId.current != null) {
      connection.removeOnLogsListener(logsSubId.current).catch(() => {});
      logsSubId.current = null;
    }
  }, [connection]);

  // PUBLIC_INTERFACE
  const setMode = useCallback(
    (m: GameMode) => {
      // Switching modes resets the current game
      leaveGame();
      setModeState(m);
    },
    [leaveGame]
  );

  const you = publicKey ? publicKey.toBase58() : null;

  const state: GameSnapshot = {
    id: gameId,
    creator,
    joiner,
    you,
    role,
    board: derived.board,
    actions,
    status: derived.status,
    turn: derived.turn,
    mode,
    error,
  };

  const value: GameContextShape = {
    state,
    createGame: async () => {
      try {
        return await createGame();
      } catch (e: unknown) {
        setError(getErrorMessage(e, "Failed to create game"));
        throw e;
      }
    },
    joinGame: async (id: string) => {
      try {
        await joinGame(id);
      } catch (e: unknown) {
        setError(getErrorMessage(e, "Failed to join game"));
        throw e;
      }
    },
    makeMove,
    leaveGame,
    setMode,
    startVsComputer: async () => {
      try {
        return await startComputerOnChain();
      } catch (e: unknown) {
        setError(getErrorMessage(e, "Failed to start vs Computer"));
        throw e;
      }
    },
  };

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

/**
 * PUBLIC_INTERFACE
 * Hook to access the GameContext.
 */
export function useGame(): GameContextShape {
  /** Provides game state and actions for UI components. */
  const ctx = useContext(GameContext);
  if (!ctx) {
    throw new Error("useGame must be used within <GameProvider>");
  }
  return ctx;
}

// Helpers

function extractMemoFromLogLine(line: string): string | null {
  // Accept multiple memo log patterns
  // Examples:
  //  - "Program log: Memo (len 27): T3|v1|create|<...>"
  //  - "Program log: Memo: T3|v1|move|<...>"
  if (!line.includes("Memo")) return null;
  const idx = line.indexOf("T3|v1|");
  if (idx === -1) return null;
  return line.slice(idx).trim();
}

async function fetchRecentHistory(connection: Connection, owner: string, gameId: string) {
  // Fetch a small number of recent signatures and parse parsed transactions to discover memos
  // This is a best-effort to hydrate initial view after joining.
  try {
    const ownerKey = new PublicKey(owner);
    const signatures = await connection.getSignaturesForAddress(ownerKey, { limit: 40 });

    const out: { actions: T3Envelope[]; creator?: string } = { actions: [] };

    for (const sig of signatures) {
      const tx = await connection.getParsedTransaction(sig.signature, {
        commitment: "confirmed",
        maxSupportedTransactionVersion: 0,
      });
      if (!tx?.meta?.logMessages) continue;
      for (const log of tx.meta.logMessages) {
        const memo = extractMemoFromLogLine(log);
        if (!memo) continue;
        const parsed = parseMemo(memo);
        if (!parsed) continue;
        if (parsed.action.gameId !== gameId) continue;

        const env: T3Envelope = { ...parsed, signature: sig.signature, slot: tx.slot, timestamp: tx.blockTime ?? undefined };
        out.actions.push(env);

        if (parsed.action.kind === "create") {
          out.creator = parsed.action.creator;
        }
      }
    }

    // Sort by slot (ascending)
    out.actions.sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0));
    return out;
  } catch {
    return { actions: [] as T3Envelope[] };
  }
}

function mergeEnvelopes(existing: T3Envelope[], extras: T3Envelope[]) {
  const map = new Map<string, T3Envelope>();
  for (const e of existing) {
    const key = e.signature ? `${e.signature}` : `${e.raw}-${e.slot ?? ""}`;
    map.set(key, e);
  }
  for (const e of extras) {
    const key = e.signature ? `${e.signature}` : `${e.raw}-${e.slot ?? ""}`;
    if (!map.has(key)) map.set(key, e);
  }
  return Array.from(map.values()).sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0));
}

/** Internal: type guard for generic records */
function isRecord(u: unknown): u is Record<string, unknown> {
  return typeof u === "object" && u !== null;
}

/** Internal: extract wallet error details (message, name, logs, cause) without using `any` */
function extractWalletErrorDetails(e: unknown): string[] {
  const details: string[] = [];
  if (isRecord(e)) {
    const msg = e.message;
    if (typeof msg === "string") details.push(msg);

    const name = e.name;
    if (typeof name === "string") details.push(`(${name})`);

    const logsUnknown = (e as Record<string, unknown>).logs;
    if (Array.isArray(logsUnknown)) {
      const strLogs = (logsUnknown as unknown[]).filter((l): l is string => typeof l === "string");
      if (strLogs.length) details.push(`Logs: ${strLogs.join(" | ")}`);
    }

    const cause = (e as Record<string, unknown>).cause;
    if (isRecord(cause) && typeof cause.message === "string") {
      details.push(`Cause: ${cause.message}`);
    }
  }
  return details;
}

/** Safely extract an error message from unknown error values */
function getErrorMessage(e: unknown, fallback: string): string {
  if (e && typeof e === "object" && "message" in e) {
    const maybe = e as Record<string, unknown>;
    if (typeof maybe.message === "string") return maybe.message;
  }
  if (typeof e === "string") return e;
  return fallback;
}
