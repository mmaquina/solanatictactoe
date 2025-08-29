"use client";

/**
 * Utilities to read environment configuration for Solana connection.
 * Uses NEXT_PUBLIC_* variables per Next.js best practices for client exposure.
 */

// PUBLIC_INTERFACE
export function getSolanaRpcUrl(): string {
  /** Returns the configured Solana RPC URL. Falls back to devnet if not provided. */
  const url = process.env.NEXT_PUBLIC_SOLANA_RPC_URL;
  return url && url.trim().length > 0 ? url : "https://api.devnet.solana.com";
}

// PUBLIC_INTERFACE
export function getSolanaCluster(): "mainnet-beta" | "testnet" | "devnet" | "custom" {
  /** Returns the configured Solana cluster name. Defaults to "devnet". */
  const cluster = process.env.NEXT_PUBLIC_SOLANA_CLUSTER as
    | "mainnet-beta"
    | "testnet"
    | "devnet"
    | "custom"
    | undefined;
  return cluster ?? "devnet";
}
