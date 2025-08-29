"use client";

import React, { useState } from "react";
import { useGame } from "../state/GameContext";

/**
 * PUBLIC_INTERFACE
 * Controls for selecting game mode (multiplayer or vs computer), starting or joining games, and resetting.
 */
export default function GameControls() {
  const { state, createGame, joinGame, leaveGame, setMode, startVsComputer } = useGame();
  const [joinId, setJoinId] = useState("");

  const handleCreate = async () => {
    const id = await createGame();
    setJoinId(id);
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    await joinGame(joinId.trim());
  };

  const handleStartVsComputer = async () => {
    const id = await startVsComputer();
    setJoinId(id);
  };

  const isMultiplayer = state.mode === "multiplayer";

  return (
    <section className="w-full max-w-5xl mx-auto px-4 mt-8">
      <div className="rounded-xl border border-gray-100 bg-white/80 shadow-sm p-4">
        {/* Mode selection */}
        <div className="flex flex-wrap items-center gap-2 justify-start mb-3">
          <span className="text-sm text-gray-600">Mode:</span>
          <div className="inline-flex rounded-md border border-gray-200 overflow-hidden">
            <button
              type="button"
              onClick={() => setMode("multiplayer")}
              className={
                "px-3 py-1.5 text-sm " +
                (isMultiplayer ? "bg-indigo-600 text-white" : "bg-white text-gray-700 hover:bg-gray-50")
              }
              aria-pressed={isMultiplayer}
            >
              On-chain multiplayer
            </button>
            <button
              type="button"
              onClick={() => setMode("computer")}
              className={
                "px-3 py-1.5 text-sm " +
                (!isMultiplayer ? "bg-indigo-600 text-white" : "bg-white text-gray-700 hover:bg-gray-50")
              }
              aria-pressed={!isMultiplayer}
            >
              Vs Computer (AI)
            </button>
          </div>
        </div>

        {/* Controls per mode */}
        <div className="flex flex-wrap items-center gap-3 justify-between">
          <div className="flex items-center gap-3">
            {isMultiplayer ? (
              <>
                <button
                  onClick={handleCreate}
                  className="rounded-md bg-[var(--color-primary)] text-white px-4 py-2 text-sm font-medium hover:bg-indigo-700 transition-colors"
                  aria-label="Create game"
                >
                  Create New Game
                </button>

                <form onSubmit={handleJoin} className="flex items-center gap-2">
                  <input
                    type="text"
                    inputMode="text"
                    placeholder="Enter Game ID to join"
                    className="w-56 rounded-md border border-gray-200 bg-white px-3 py-2 text-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                    value={joinId}
                    onChange={(e) => setJoinId(e.target.value)}
                    aria-label="Game ID"
                  />
                  <button
                    type="submit"
                    className="rounded-md bg-[var(--color-accent)] text-gray-900 px-4 py-2 text-sm font-medium hover:brightness-95 transition-colors"
                    aria-label="Join game"
                  >
                    Join
                  </button>
                </form>
              </>
            ) : (
              <>
                <button
                  onClick={handleStartVsComputer}
                  className="rounded-md bg-[var(--color-primary)] text-white px-4 py-2 text-sm font-medium hover:bg-indigo-700 transition-colors"
                  aria-label="Start vs Computer"
                >
                  Start vs Computer
                </button>
                <p className="text-sm text-gray-500">
                  On-chain vs AI. You will sign transactions for both players (your move and the AI&#39;s memo).
                </p>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isMultiplayer && (
              <button
                onClick={() => {
                  if (state.id) {
                    navigator.clipboard.writeText(state.id).catch(() => {});
                  }
                }}
                className="rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-700 hover:bg-gray-100"
                disabled={!state.id}
                aria-label="Copy Game ID"
                title={state.id ? "Copy Game ID" : "No active game"}
              >
                Copy ID
              </button>
            )}

            <button
              onClick={leaveGame}
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 hover:bg-red-100"
              aria-label="Leave game"
            >
              Leave
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
