export type GiftCategory =
  | "audio"
  | "kitchen"
  | "desk"
  | "camera"
  | "vinyl"
  | "travel"
  | "books"
  | "tickets";

export type ItemStatus = "Active" | "Funded" | "Claimed" | "Refunded";

export interface WishItem {
  readonly id: number;
  readonly owner: string;
  readonly token: string;
  readonly title: string;
  readonly category: GiftCategory;
  readonly priceStroops: bigint;
  readonly fundedStroops: bigint;
  readonly deadline: number; // unix seconds
  readonly status: ItemStatus;
  readonly contributors: readonly string[];
}

export type PersonaId = "ada" | "tunde" | "maya";

export interface DemoPersona {
  readonly id: PersonaId;
  readonly name: string;
  readonly role: "Friend" | "Birthday Owner";
  readonly publicKey: string;
  readonly fundedOnTestnet: boolean;
}

export type WalletMode = "demo" | "freighter";

export interface TxActivity {
  readonly id: string;
  readonly label: string;
  readonly hash: string;
  readonly itemId?: number;
  readonly amountXlm?: number;
  readonly actor?: string;
  readonly createdAt: string;
}

export const STROOPS_PER_XLM = 10_000_000n;

export function stroopsToXlm(stroops: bigint): number {
  return Number(stroops) / 1e7;
}

export function xlmToStroops(input: string | number): bigint | null {
  const raw = typeof input === "number" ? input.toString() : input.trim();
  if (!/^\d+(\.\d{1,7})?$/.test(raw)) return null;
  const [whole, frac = ""] = raw.split(".");
  const stroops = BigInt(whole) * STROOPS_PER_XLM + BigInt((frac + "0000000").slice(0, 7));
  return stroops > 0n ? stroops : null;
}

export function formatXlm(stroops: bigint): string {
  const val = stroopsToXlm(stroops);
  if (Number.isInteger(val)) return `${val} XLM`;
  return `${val.toFixed(2).replace(/\.?0+$/, "")} XLM`;
}

export function shortAddress(addr: string): string {
  if (addr.length <= 12) return addr;
  return `${addr.slice(0, 5)}…${addr.slice(-5)}`;
}

export function percentFunded(item: Pick<WishItem, "fundedStroops" | "priceStroops">): number {
  if (item.priceStroops <= 0n) return 0;
  const pct = Number((item.fundedStroops * 100n) / item.priceStroops);
  return Math.max(0, Math.min(100, pct));
}

export function remainingStroops(item: Pick<WishItem, "fundedStroops" | "priceStroops">): bigint {
  const rem = item.priceStroops - item.fundedStroops;
  return rem > 0n ? rem : 0n;
}

export function isExpired(item: Pick<WishItem, "deadline">, nowSec = Math.floor(Date.now() / 1000)): boolean {
  return nowSec > item.deadline;
}

export function timeRemainingLabel(deadline: number, nowSec = Math.floor(Date.now() / 1000)): string {
  const diff = deadline - nowSec;
  if (diff <= 0) return "Deadline passed";
  const days = Math.floor(diff / 86_400);
  if (days >= 1) return days === 1 ? "1 day left" : `${days} days left`;
  const hours = Math.floor(diff / 3_600);
  if (hours >= 1) return hours === 1 ? "1 hour left" : `${hours} hours left`;
  const mins = Math.max(1, Math.floor(diff / 60));
  return mins === 1 ? "1 min left" : `${mins} mins left`;
}

export function normalizeStatus(raw: unknown): ItemStatus {
  if (raw === 1 || raw === "1" || raw === "Funded") return "Funded";
  if (raw === 2 || raw === "2" || raw === "Claimed") return "Claimed";
  if (raw === 3 || raw === "3" || raw === "Refunded") return "Refunded";
  return "Active";
}

export function normalizeCategory(raw: string): GiftCategory {
  const allowed: GiftCategory[] = [
    "audio",
    "kitchen",
    "desk",
    "camera",
    "vinyl",
    "travel",
    "books",
    "tickets",
  ];
  return allowed.includes(raw as GiftCategory) ? (raw as GiftCategory) : "audio";
}
