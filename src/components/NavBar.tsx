"use client";

import React from "react";
import dynamic from "next/dynamic";
import { useGame } from "../state/GameContext";

// Client-only render of the WalletMultiButton to prevent SSR hydration mismatch.
// We avoid rendering the wallet UI during SSR by using a dynamic import with ssr: false.
const WalletButton = dynamic(
  () =>
    import("@solana/wallet-adapter-react-ui").then(
      (m) => m.WalletMultiButton
    ),
  { ssr: false }
);

/**
 * PUBLIC_INTERFACE
 * Top navigation bar with branding, wallet connect, and active game info.
 */
export default function NavBar() {
  const { state } = useGame();

  return (
    <nav
      className="w-full sticky top-0 z-30 border-b border-gray-100 bg-white/70 backdrop-blur supports-[backdrop-filter]:bg-white/60"
      role="navigation"
      aria-label="Top navigation"
    >
      <div className="mx-auto max-w-5xl px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div
            aria-hidden
            className="h-9 w-9 rounded-md bg-[var(--color-primary)] text-white grid place-items-center font-bold"
          >
            T3
          </div>
          <div className="flex flex-col leading-tight">
            <span className="text-sm text-gray-500">On-Chain</span>
            <h1 className="text-lg font-semibold text-gray-900">Tic Tac Toe</h1>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {state.id && (
            <div
              className="hidden md:flex rounded-md bg-gray-50 px-3 py-1.5 text-xs text-gray-600 border border-gray-200"
              title="Active Game ID"
              aria-label="Active Game ID"
            >
              Game: <span className="ml-1 font-mono">{state.id.slice(0, 8)}…</span>
            </div>
          )}
          <WalletButton className="!bg-[var(--color-primary)] hover:!bg-indigo-700 !text-white !rounded-md !h-10 !px-4 !py-2 !text-sm" />
        </div>
      </div>
    </nav>
  );
}
