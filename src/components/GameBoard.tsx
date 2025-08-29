"use client";

import React from "react";
import clsx from "clsx";
import { useGame } from "../state/GameContext";

/**
 * PUBLIC_INTERFACE
 * The main tic tac toe board UI. Displays current state and allows clicking to make a move.
 */
export default function GameBoard() {
  const { state, makeMove } = useGame();

  const statusText = (() => {
    switch (state.status) {
      case "idle":
        return "Create or join a game to begin.";
      case "waiting":
        return "Waiting for an opponent to join…";
      case "active":
        return state.role
          ? state.turn === state.role
            ? `Your turn (${state.role})`
            : `Opponent's turn (${state.turn})`
          : `Game in progress`;
      case "x_won":
        return "X wins!";
      case "o_won":
        return "O wins!";
      case "draw":
        return "Draw!";
    }
  })();

  return (
    <section className="w-full max-w-5xl mx-auto px-4">
      <div className="flex flex-col md:flex-row gap-8 items-center justify-center">
        <div className="grow">
          <div className="mb-4 text-center">
            <p className="text-sm text-gray-500">
              {state.id
                ? `Game ID: ${state.id}`
                : state.mode === "computer"
                ? "Local game (vs Computer)"
                : "No game"}
            </p>
            <h2 className="mt-1 text-xl font-semibold text-gray-900">{statusText}</h2>
            {state.error && <p className="mt-2 text-sm text-red-600">{state.error}</p>}
          </div>

          <div
            className="grid grid-cols-3 gap-3 p-4 rounded-xl bg-white/80 border border-gray-100 shadow-sm"
            role="grid"
            aria-label="Tic Tac Toe Board"
          >
            {state.board.map((cell, idx) => {
              const disabled =
                state.status !== "active" || cell !== null || state.role == null || state.turn !== state.role;
              return (
                <button
                  key={idx}
                  role="gridcell"
                  aria-label={`Cell ${idx}`}
                  onClick={() => makeMove(idx)}
                  disabled={disabled}
                  className={clsx(
                    "aspect-square rounded-lg border text-4xl font-semibold",
                    "flex items-center justify-center select-none",
                    "transition-colors",
                    disabled
                      ? "bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed"
                      : "bg-indigo-50 hover:bg-indigo-100 border-indigo-200 text-indigo-700"
                  )}
                >
                  {cell ?? ""}
                </button>
              );
            })}
          </div>
        </div>

        <aside className="w-full md:w-80 shrink-0">
          <div className="rounded-xl border border-gray-100 bg-white/80 shadow-sm p-4">
            <h3 className="text-sm font-semibold text-gray-700">Players</h3>
            <dl className="mt-2 text-sm">
              <div className="flex items-center justify-between py-1">
                <dt className="text-gray-500">X (creator)</dt>
                <dd className="font-mono text-gray-800">{shortKey(state.creator)}</dd>
              </div>
              <div className="flex items-center justify-between py-1">
                <dt className="text-gray-500">O (joiner)</dt>
                <dd className="font-mono text-gray-800">{shortKey(state.joiner)}</dd>
              </div>
              <div className="flex items-center justify-between py-1 border-t mt-2 pt-2">
                <dt className="text-gray-500">You</dt>
                <dd className="font-mono text-gray-800">
                  {shortKey(state.you)} {state.role ? `(${state.role})` : ""}
                </dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </section>
  );
}

function shortKey(k: string | null | undefined) {
  if (!k) return "—";
  if (k.length <= 8) return k;
  return `${k.slice(0, 4)}…${k.slice(-4)}`;
}
