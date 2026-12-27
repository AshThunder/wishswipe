import { describe, expect, it, vi } from "vitest";
import { Keypair, StrKey } from "@stellar/stellar-sdk";
import {
  VISITOR_WALLET_STORAGE_KEY,
  clearVisitorWallet,
  createVisitorWallet,
  getVisitorKeypair,
  loadVisitorWallet,
  markVisitorWalletFunded,
} from "../src/lib/visitor-wallet";
import { fundWithFriendbot } from "../src/lib/friendbot";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

describe("per-visitor demo wallet storage", () => {
  it("returns null when this browser has no visitor wallet", () => {
    expect(loadVisitorWallet(memoryStorage())).toBeNull();
  });

  it("creates a valid keypair and reuses it on the next visit", () => {
    const store = memoryStorage();
    const created = createVisitorWallet(store);
    expect(StrKey.isValidEd25519PublicKey(created.publicKey)).toBe(true);
    expect(created.funded).toBe(false);

    const again = loadVisitorWallet(store);
    expect(again?.publicKey).toBe(created.publicKey);
    expect(getVisitorKeypair(store)?.publicKey()).toBe(created.publicKey);
  });

  it("gives different browsers different addresses", () => {
    const a = createVisitorWallet(memoryStorage());
    const b = createVisitorWallet(memoryStorage());
    expect(a.publicKey).not.toBe(b.publicKey);
  });

  it("never exposes the secret in the public wallet object", () => {
    const store = memoryStorage();
    const created = createVisitorWallet(store);
    expect(Object.keys(created).sort()).toEqual(["createdAt", "funded", "publicKey"]);
    expect(JSON.stringify(created)).not.toMatch(/"S[A-Z2-7]{55}"/);
  });

  it("remembers funding and replaces the wallet on New wallet", () => {
    const store = memoryStorage();
    const first = createVisitorWallet(store);
    expect(markVisitorWalletFunded(store)?.funded).toBe(true);
    expect(loadVisitorWallet(store)?.funded).toBe(true);

    const second = createVisitorWallet(store);
    expect(second.publicKey).not.toBe(first.publicKey);
    expect(second.funded).toBe(false);
  });

  it("clears the wallet on reset", () => {
    const store = memoryStorage();
    createVisitorWallet(store);
    clearVisitorWallet(store);
    expect(loadVisitorWallet(store)).toBeNull();
    expect(getVisitorKeypair(store)).toBeNull();
  });

  it("ignores corrupt or mismatched stored data", () => {
    const store = memoryStorage();
    store.setItem(VISITOR_WALLET_STORAGE_KEY, "{not json");
    expect(loadVisitorWallet(store)).toBeNull();

    store.setItem(
      VISITOR_WALLET_STORAGE_KEY,
      JSON.stringify({ secret: Keypair.random().secret(), publicKey: Keypair.random().publicKey() })
    );
    expect(loadVisitorWallet(store)).toBeNull();
  });
});

function jsonResponse(status: number, body: string): Response {
  return new Response(body, { status });
}

describe("Friendbot funding", () => {
  const pk = Keypair.random().publicKey();

  it("succeeds when Friendbot funds the account", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(200, "{}"));
    const res = await fundWithFriendbot(pk, { fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(res).toEqual({ ok: true });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("treats an already-funded account as success", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(400, '{"detail":"createAccountAlreadyExist"}'));
    const res = await fundWithFriendbot(pk, { fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(res.ok).toBe(true);
  });

  it("retries transient failures and then succeeds", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(503, "unavailable"))
      .mockRejectedValueOnce(new TypeError("network"))
      .mockResolvedValueOnce(jsonResponse(200, "{}"));
    const attempts: number[] = [];
    const res = await fundWithFriendbot(pk, {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      retryDelayMs: 0,
      onAttempt: (n) => attempts.push(n),
    });
    expect(res.ok).toBe(true);
    expect(attempts).toEqual([1, 2, 3]);
  });

  it("reports rate limiting without retrying", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(429, "Too Many Requests"));
    const res = await fundWithFriendbot(pk, {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      retryDelayMs: 0,
    });
    expect(res).toMatchObject({ ok: false, rateLimited: true });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("gives up after the configured attempts", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(500, "boom"));
    const res = await fundWithFriendbot(pk, {
      fetchImpl: fetchImpl as unknown as typeof fetch,
      attempts: 2,
      retryDelayMs: 0,
    });
    expect(res).toMatchObject({ ok: false, rateLimited: false });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});
