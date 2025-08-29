"use client";

import { PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";
import { Buffer } from "buffer";

export const MEMO_PROGRAM_ID = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");

/**
 * PUBLIC_INTERFACE
 * Builds a Memo instruction containing the provided text.
 */
export function buildMemoInstruction(text: string): TransactionInstruction {
  /** Construct a Memo program instruction using Buffer to satisfy web3.js types. */
  const data = Buffer.from(text, "utf8");
  return new TransactionInstruction({
    programId: MEMO_PROGRAM_ID,
    data,
    keys: [],
  });
}

/**
 * PUBLIC_INTERFACE
 * Create a transaction with a single Memo instruction. The caller (wallet adapter)
 * should submit this transaction using its sendTransaction method.
 */
export function buildMemoTransaction(text: string): Transaction {
  /** Return a Transaction containing a memo instruction. */
  const tx = new Transaction();
  tx.add(buildMemoInstruction(text));
  return tx;
}
