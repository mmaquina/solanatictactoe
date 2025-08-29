"use client";

import { Connection, clusterApiUrl } from "@solana/web3.js";
import { getSolanaCluster, getSolanaRpcUrl } from "../env";

let _connection: Connection | null = null;

/**
 * PUBLIC_INTERFACE
 * Returns a memoized Connection to the configured Solana cluster.
 */
export function getSolanaConnection(): Connection {
  /** Obtain a Connection instance using env configuration. */
  if (_connection) return _connection;

  const cluster = getSolanaCluster();
  const rpcUrl = getSolanaRpcUrl();
  const endpoint = cluster === "custom" ? rpcUrl : rpcUrl || clusterApiUrl(cluster);

  _connection = new Connection(endpoint, {
    commitment: "confirmed",
    confirmTransactionInitialTimeout: 60_000,
  });
  return _connection;
}
