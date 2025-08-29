import type { Metadata } from "next";
import "./globals.css";
import SolanaProvider from "../providers/SolanaProvider";
import NavBar from "../components/NavBar";
import { GameProvider } from "../state/GameContext";

export const metadata: Metadata = {
  title: "On-Chain Tic Tac Toe",
  description: "A browser-based tic tac toe where moves are recorded on Solana.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="app-container" suppressHydrationWarning>
        <SolanaProvider>
          <GameProvider>
            <NavBar />
            {children}
          </GameProvider>
        </SolanaProvider>
      </body>
    </html>
  );
}
