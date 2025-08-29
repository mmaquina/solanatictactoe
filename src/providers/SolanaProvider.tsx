"use client";

import React, { useMemo } from "react";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { PhantomWalletAdapter } from "@solana/wallet-adapter-phantom";
import { SolflareWalletAdapter } from "@solana/wallet-adapter-solflare";
import "@solana/wallet-adapter-react-ui/styles.css";
import { getSolanaRpcUrl } from "../lib/env";

/**
 * PUBLIC_INTERFACE
 * Top-level provider that connects the app to a Solana RPC endpoint
 * and exposes wallet adapters for user authorization and signing.
 */
export default function SolanaProvider({ children }: { children: React.ReactNode }) {
  /** Wraps children with ConnectionProvider and WalletProvider */
  const endpoint = getSolanaRpcUrl();

  const wallets = useMemo(
    () => [new PhantomWalletAdapter(), new SolflareWalletAdapter()],
    []
  );

  return (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
