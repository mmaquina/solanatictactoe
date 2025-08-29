"use client";

export type Mark = "X" | "O";
export type Cell = Mark | null;

export type T3Action =
  | { kind: "create"; gameId: string; creator: string }
  | { kind: "join"; gameId: string; joiner: string }
  | { kind: "move"; gameId: string; index: number; by: Mark; player: string };

export type T3Envelope = {
  /** Full raw memo string as posted on-chain */
  raw: string;
  /** Parsed action payload */
  action: T3Action;
  /** Optional chain metadata */
  signature?: string;
  slot?: number;
  timestamp?: number;
};

const PREFIX = "T3|v1|";

export function encodeCreate(gameId: string, creator: string): string {
  return `${PREFIX}create|${gameId}|${creator}`;
}

export function encodeJoin(gameId: string, joiner: string): string {
  return `${PREFIX}join|${gameId}|${joiner}`;
}

export function encodeMove(gameId: string, index: number, by: Mark, player: string): string {
  return `${PREFIX}move|${gameId}|${index}|${by}|${player}`;
}

/**
 * PUBLIC_INTERFACE
 * Parse a raw memo text into a T3 typed envelope if it matches our format.
 */
export function parseMemo(text: string): T3Envelope | null {
  /** Returns a parsed memo or null if unrelated. */
  if (!text.startsWith(PREFIX)) return null;
  const raw = text;
  const payload = text.slice(PREFIX.length);
  const parts = payload.split("|");
  const [kind, ...rest] = parts;

  try {
    switch (kind) {
      case "create": {
        const [gameId, creator] = rest;
        if (!gameId || !creator) return null;
        return {
          raw,
          action: { kind: "create", gameId, creator },
        };
      }
      case "join": {
        const [gameId, joiner] = rest;
        if (!gameId || !joiner) return null;
        return {
          raw,
          action: { kind: "join", gameId, joiner },
        };
      }
      case "move": {
        const [gameId, indexStr, by, player] = rest;
        const index = Number(indexStr);
        if (!gameId || Number.isNaN(index) || (by !== "X" && by !== "O") || !player) return null;
        return {
          raw,
          action: { kind: "move", gameId, index, by: by as Mark, player },
        };
      }
      default:
        return null;
    }
  } catch {
    return null;
  }
}

/**
 * PUBLIC_INTERFACE
 * Compute the winner and whether the board is full.
 */
export function computeWinner(cells: Cell[]): { winner: Mark | null; isFull: boolean } {
  /** Finds a winning line or determines a draw/full board. */
  const lines = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ] as const;

  for (const [a, b, c] of lines) {
    if (cells[a] && cells[a] === cells[b] && cells[a] === cells[c]) {
      return { winner: cells[a] as Mark, isFull: true };
    }
  }
  const isFull = cells.every((c) => c !== null);
  return { winner: null, isFull };
}

/**
 * PUBLIC_INTERFACE
 * Build current board state from ordered actions.
 */
export function buildBoardFromActions(actions: T3Action[]): {
  board: Cell[];
  turn: Mark;
} {
  /** Applies moves in-order to produce the board and next turn. */
  const board: Cell[] = Array.from({ length: 9 }, () => null);
  let turn: Mark = "X";
  for (const a of actions) {
    if (a.kind !== "move") continue;
    if (board[a.index] == null) {
      board[a.index] = a.by;
      turn = a.by === "X" ? "O" : "X";
    }
  }
  return { board, turn };
}

/**
 * PUBLIC_INTERFACE
 * Simple/medium rule-based AI to select the next move for the given mark.
 * Strategy: win > block > center > corner > side. Returns -1 if no legal moves.
 */
export function chooseAIMove(board: Cell[], ai: Mark): number {
  const emptyIndices = board
    .map((c, i) => (c === null ? i : -1))
    .filter((i) => i !== -1) as number[];
  if (emptyIndices.length === 0) return -1;

  const opponent: Mark = ai === "X" ? "O" : "X";

  // Try to win
  for (const i of emptyIndices) {
    const b = board.slice();
    b[i] = ai;
    const { winner } = computeWinner(b);
    if (winner === ai) return i;
  }

  // Block opponent's win
  for (const i of emptyIndices) {
    const b = board.slice();
    b[i] = opponent;
    const { winner } = computeWinner(b);
    if (winner === opponent) return i;
  }

  // Take center
  if (board[4] === null) return 4;

  // Take a corner
  const corners = [0, 2, 6, 8];
  for (const i of corners) {
    if (board[i] === null) return i;
  }

  // Take a side
  const sides = [1, 3, 5, 7];
  for (const i of sides) {
    if (board[i] === null) return i;
  }

  return emptyIndices[0];
}
