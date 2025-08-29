"use client";

import GameBoard from "../components/GameBoard";
import GameControls from "../components/GameControls";
import GameHistory from "../components/GameHistory";

export default function Home() {
  return (
    <main className="bg-white">
      <section className="py-8">
        <div className="mx-auto max-w-5xl px-4">
          <div className="mb-6">
            <p className="text-sm text-gray-500">
              Choose On-chain multiplayer or On-chain vs Computer (AI). All moves are recorded on Solana via the Memo program. In vs AI, you will sign transactions for both sides.
            </p>
          </div>
        </div>

        <GameBoard />
        <GameControls />
        <GameHistory />
      </section>
    </main>
  );
}
