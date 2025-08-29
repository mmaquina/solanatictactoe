"use client";

import React from "react";
import { useGame } from "../state/GameContext";
import { T3Envelope } from "../utils/t3";

/**
 * PUBLIC_INTERFACE
 * Shows the list of actions discovered for the current game.
 * Displays on-chain info when in multiplayer mode, and local info for vs-computer.
 */
export default function GameHistory() {
  const { state } = useGame();

  const items = state.actions;

  return (
    <section className="w-full max-w-5xl mx-auto px-4 mt-8">
      <div className="rounded-xl border border-gray-100 bg-white/80 shadow-sm p-4">
        <h3 className="text-sm font-semibold text-gray-700">
          On-Chain History {state.mode === "computer" ? "(vs AI)" : ""}
        </h3>
        {items.length === 0 ? (
          <p className="mt-2 text-sm text-gray-500">
            {state.mode === "multiplayer" ? "No on-chain events yet." : "No events yet."}
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-gray-100">
            {items.map((evt, idx) => (
              <li key={(evt.signature ?? "") + idx} className="py-2 text-sm flex items-center justify-between gap-4">
                <span className="text-gray-800">{renderEvent(evt)}</span>
                <span className="text-gray-400 font-mono text-xs">
                  {evt.signature ? shortSig(evt.signature) : state.mode === "multiplayer" ? "—" : "local"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function renderEvent(e: T3Envelope) {
  const a = e.action;
  switch (a.kind) {
    case "create":
      return (
        <>
          Game created by <code className="font-mono">{shortKey(a.creator)}</code>
        </>
      );
    case "join":
      return (
        <>
          Joined by <code className="font-mono">{shortKey(a.joiner)}</code>
        </>
      );
    case "move":
      return (
        <>
          Move {a.by} at cell {a.index} by <code className="font-mono">{shortKey(a.player)}</code>
          {a.player === "AI" ? (
            <span className="ml-2 inline-flex items-center rounded bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 border border-indigo-200">
              AI move (signed by you)
            </span>
          ) : null}
        </>
      );
  }
}

function shortSig(s: string) {
  return `${s.slice(0, 6)}…${s.slice(-6)}`;
}
function shortKey(k: string) {
  if (!k) return "—";
  if (k.length <= 8) return k;
  return `${k.slice(0, 4)}…${k.slice(-4)}`;
}
