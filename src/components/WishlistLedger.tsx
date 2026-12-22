import { ArrowUpRight, CheckCircle2, Clock, RotateCcw } from "lucide-react";
import { type TxActivity, type WishItem, formatXlm, percentFunded } from "../lib/types";
import { CONTRACT_ID, explorerContractUrl, explorerTxUrl } from "../lib/stellar";
import { GiftArtwork } from "./GiftArtwork";

interface WishlistLedgerProps {
  items: readonly WishItem[];
  activities: readonly TxActivity[];
  activeItemId?: number;
  onSelectItem: (item: WishItem) => void;
}

export function WishlistLedger({
  items,
  activities,
  activeItemId,
  onSelectItem,
}: WishlistLedgerProps) {
  return (
    <aside className="space-y-6" aria-label="Wishlist registry and on-chain activity">
      <section
        className="rounded-[var(--radius-lg)] border p-5"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--line)" }}
      >
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-[var(--text)]">
            All gifts on-chain
          </h2>
          <span className="text-xs font-medium tabular-nums text-[var(--text-muted)]">
            {items.length} items
          </span>
        </div>

        <ul className="mt-4 space-y-2.5">
          {items.map((item) => {
            const pct = percentFunded(item);
            const selected = item.id === activeItemId;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onSelectItem(item)}
                  className="flex min-h-[60px] w-full items-center gap-3 rounded-[var(--radius-md)] border p-2.5 text-left transition-colors hover:bg-[var(--surface-subtle)]"
                  style={{
                    borderColor: selected ? "var(--accent)" : "transparent",
                    backgroundColor: selected ? "var(--surface-subtle)" : "transparent",
                  }}
                >
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)]"
                    style={{ backgroundColor: "var(--surface-subtle)" }}
                  >
                    <GiftArtwork category={item.category} className="h-9 w-9" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[var(--text)]">
                      {item.title}
                    </p>
                    <p className="text-xs tabular-nums text-[var(--text-muted)]">
                      {formatXlm(item.fundedStroops)} of {formatXlm(item.priceStroops)}
                    </p>
                  </div>
                  <span
                    className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums"
                    style={{
                      backgroundColor:
                        item.status === "Refunded"
                          ? "var(--danger-soft)"
                          : item.status === "Funded" || item.status === "Claimed"
                            ? "var(--funded-soft)"
                            : "var(--accent-soft)",
                      color:
                        item.status === "Refunded"
                          ? "#9F1239"
                          : item.status === "Funded" || item.status === "Claimed"
                            ? "#1E40AF"
                            : "#115E59",
                    }}
                  >
                    {item.status === "Claimed" && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                    {item.status === "Refunded" && <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
                    {item.status === "Active" && <Clock className="h-3.5 w-3.5" aria-hidden="true" />}
                    {item.status === "Active" ? `${pct}%` : item.status}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section
        className="rounded-[var(--radius-lg)] border p-5"
        style={{ backgroundColor: "var(--surface)", borderColor: "var(--line)" }}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-[var(--text)]">
            Testnet ledger proof
          </h2>
          <a
            href={explorerContractUrl(CONTRACT_ID)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
          >
            Contract
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>

        <ul className="mt-3 space-y-2">
          {activities.slice(0, 7).map((act) => (
            <li key={act.id} className="flex items-start justify-between gap-2 py-1 text-xs">
              <div className="min-w-0">
                <p className="font-medium text-[var(--text)]">{act.label}</p>
                {act.actor && (
                  <p className="text-[var(--text-muted)]">
                    Signed by {act.actor}
                    {act.amountXlm ? ` (${act.amountXlm} XLM)` : ""}
                  </p>
                )}
              </div>
              <a
                href={explorerTxUrl(act.hash)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 items-center gap-0.5 font-medium tabular-nums text-[var(--accent)] hover:underline"
                aria-label={`Open transaction ${act.hash.slice(0, 8)} on Stellar Expert`}
              >
                {act.hash.slice(0, 6)}…
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      </section>
    </aside>
  );
}
