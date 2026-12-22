import { describe, expect, it } from "vitest";
import {
  CONTRACT_ID,
  buildAddItemOp,
  buildClaimOp,
  buildContributeOp,
  buildRefundAllOp,
  getSeededActivities,
  getSnapshotItems,
  mapContractError,
} from "../src/lib/stellar";
import { Keypair } from "@stellar/stellar-sdk";

describe("WishSwipe Stellar helpers", () => {
  it("maps Soroban contract error codes to human-readable messages", () => {
    expect(mapContractError("HostError: Error(Contract, #7)")).toContain("Overpay blocked");
    expect(mapContractError("HostError: Error(Contract, #9)")).toContain("wishlist owner");
    expect(mapContractError("HostError: Error(Contract, #11)")).toContain("deadline passes");
  });

  it("loads verified testnet snapshot items and proof activities", () => {
    expect(CONTRACT_ID.startsWith("C")).toBe(true);
    const items = getSnapshotItems();
    expect(items.length).toBe(5);
    expect(items[0].title).toBe("Studio Noise-Canceling Headphones");
    expect(items[3].status).toBe("Claimed");
    expect(items[4].status).toBe("Refunded");

    const acts = getSeededActivities();
    expect(acts.length).toBeGreaterThanOrEqual(5);
    expect(acts[0].hash.length).toBe(64);
  });

  it("builds valid Soroban contract operations for all 4 write methods", () => {
    const addr = Keypair.random().publicKey();
    expect(() =>
      buildAddItemOp({
        owner: addr,
        title: "Test Gift",
        category: "audio",
        priceStroops: 100_000_000n,
        deadlineSec: Math.floor(Date.now() / 1000) + 86_400,
      })
    ).not.toThrow();
    expect(() => buildContributeOp(addr, 1, 50_000_000n)).not.toThrow();
    expect(() => buildClaimOp(addr, 1)).not.toThrow();
    expect(() => buildRefundAllOp(addr, 1)).not.toThrow();
  });
});
