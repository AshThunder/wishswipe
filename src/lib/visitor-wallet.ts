import { Keypair } from "@stellar/stellar-sdk";

/**
 * Per-visitor demo wallet.
 *
 * Each browser gets its own random Stellar Testnet keypair, stored only in this
 * browser's localStorage. The secret never leaves the browser and is never logged.
 */

export const VISITOR_WALLET_STORAGE_KEY = "wishswipe_visitor_demo_wallet_v1";

export interface VisitorWallet {
  readonly publicKey: string;
  readonly funded: boolean;
  readonly createdAt: string;
}

interface StoredVisitorWallet {
  secret: string;
  publicKey: string;
  funded: boolean;
  createdAt: string;
}

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function storage(): StorageLike | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

function parse(raw: string | null): StoredVisitorWallet | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredVisitorWallet>;
    if (typeof parsed.secret !== "string" || typeof parsed.publicKey !== "string") return null;
    const kp = Keypair.fromSecret(parsed.secret);
    if (kp.publicKey() !== parsed.publicKey) return null;
    return {
      secret: parsed.secret,
      publicKey: parsed.publicKey,
      funded: Boolean(parsed.funded),
      createdAt: typeof parsed.createdAt === "string" ? parsed.createdAt : new Date(0).toISOString(),
    };
  } catch {
    return null;
  }
}

function read(store: StorageLike | null): StoredVisitorWallet | null {
  if (!store) return null;
  try {
    return parse(store.getItem(VISITOR_WALLET_STORAGE_KEY));
  } catch {
    return null;
  }
}

function write(store: StorageLike | null, value: StoredVisitorWallet): void {
  if (!store) return;
  try {
    store.setItem(VISITOR_WALLET_STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Storage may be unavailable (private mode); the wallet still works for this session.
  }
}

function toPublic(w: StoredVisitorWallet): VisitorWallet {
  return { publicKey: w.publicKey, funded: w.funded, createdAt: w.createdAt };
}

/** Returns the saved visitor wallet, or null if this browser has none. */
export function loadVisitorWallet(store: StorageLike | null = storage()): VisitorWallet | null {
  const w = read(store);
  return w ? toPublic(w) : null;
}

/** Creates a fresh random keypair and saves it, replacing any previous visitor wallet. */
export function createVisitorWallet(store: StorageLike | null = storage()): VisitorWallet {
  const kp = Keypair.random();
  const stored: StoredVisitorWallet = {
    secret: kp.secret(),
    publicKey: kp.publicKey(),
    funded: false,
    createdAt: new Date().toISOString(),
  };
  write(store, stored);
  return toPublic(stored);
}

/** Returns the signing keypair for the saved visitor wallet, or null. */
export function getVisitorKeypair(store: StorageLike | null = storage()): Keypair | null {
  const w = read(store);
  return w ? Keypair.fromSecret(w.secret) : null;
}

export function markVisitorWalletFunded(store: StorageLike | null = storage()): VisitorWallet | null {
  const w = read(store);
  if (!w) return null;
  const next = { ...w, funded: true };
  write(store, next);
  return toPublic(next);
}

/** Forgets the visitor wallet in this browser. */
export function clearVisitorWallet(store: StorageLike | null = storage()): void {
  if (!store) return;
  try {
    store.removeItem(VISITOR_WALLET_STORAGE_KEY);
  } catch {
    // ignore
  }
}
