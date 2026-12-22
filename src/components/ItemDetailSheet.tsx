import { Dialog } from "radix-ui";
import { ArrowUpRight, RotateCcw, Users, X } from "lucide-react";
import {
  type WishItem,
  formatXlm,
  isExpired,
  percentFunded,
  remainingStroops,
  shortAddress,
  timeRemainingLabel,
} from "../lib/types";
import { CONTRACT_ID, explorerAccountUrl, explorerContractUrl } from "../lib/stellar";
import { GiftArtwork } from "./GiftArtwork";

interface ItemDetailSheetProps {
  item: WishItem | null;
  currentAddress: string;
  busyAction: string | null;
  onClose: () => void;
  onChipIn: (item: WishItem) => void;
  onClaim: (item: WishItem) => Promise<void>;
  onRefund: (item: WishItem) => Promise<void>;
}

export function ItemDetailSheet({
  item,
  currentAddress,
  busyAction,
  onClose,
  onChipIn,
  onClaim,
  onRefund,
}: ItemDetailSheetProps) {
  const expired = item ? isExpired(item) : false;
  const isOwner = Boolean(item && currentAddress === item.owner);
  const canClaim = Boolean(item && item.status === "Funded" && isOwner);
  const canRefund = Boolean(item && item.status === "Active" && expired && item.fundedStroops > 0n);
  const canContribute = Boolean(item && item.status === "Active" && !expired && remainingStroops(item) > 0n);

  return (
    <Dialog.Root open={Boolean(item)} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="animate-overlay-in fixed inset-0 z-40 bg-[#0F172A]/45" />
        <Dialog.Content
          className="animate-sheet-in fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[calc(100%-32px)] max-w-[460px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[var(--radius-lg)] border p-6"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--line)",
            boxShadow: "var(--shadow-card)",
          }}
        >
          {item && (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[var(--radius-md)]"
                    style={{ backgroundColor: "var(--surface-subtle)" }}
                  >
                    <GiftArtwork category={item.category} className="h-11 w-11" />
                  </div>
                  <div>
                    <Dialog.Title className="font-display text-xl font-semibold text-[var(--text)]">
                      {item.title}
                    </Dialog.Title>
                    <Dialog.Description className="text-sm text-[var(--text-muted)]">
                      Gift #{item.id} ({item.status})
                    </Dialog.Description>
                  </div>
                </div>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-colors hover:bg-[var(--surface-subtle)]"
                    style={{ borderColor: "var(--line)", color: "var(--text-muted)" }}
                    aria-label="Close item details"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </Dialog.Close>
              </div>

              <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                <div
                  className="rounded-[var(--radius-sm)] p-3"
                  style={{ backgroundColor: "var(--surface-subtle)" }}
                >
                  <dt className="text-xs text-[var(--text-muted)]">Funded pot</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-[var(--text)]">
                    {formatXlm(item.fundedStroops)} / {formatXlm(item.priceStroops)} ({percentFunded(item)}%)
                  </dd>
                </div>
                <div
                  className="rounded-[var(--radius-sm)] p-3"
                  style={{ backgroundColor: "var(--surface-subtle)" }}
                >
                  <dt className="text-xs text-[var(--text-muted)]">Deadline</dt>
                  <dd className="mt-0.5 font-semibold text-[var(--text)]">
                    {timeRemainingLabel(item.deadline)}
                  </dd>
                </div>
              </dl>

              <div className="mt-4 space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-muted)]">Wishlist owner</span>
                  <a
                    href={explorerAccountUrl(item.owner)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline"
                  >
                    {shortAddress(item.owner)}
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-muted)]">Escrow contract</span>
                  <a
                    href={explorerContractUrl(CONTRACT_ID)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline"
                  >
                    {shortAddress(CONTRACT_ID)}
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>

              <div className="mt-5">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text)]">
                  <Users className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                  Contributors ({item.contributors.length})
                </h3>
                {item.contributors.length === 0 ? (
                  <p className="mt-2 text-sm text-[var(--text-muted)]">
                    No contributions yet. Swipe right to start the pot.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {item.contributors.map((addr) => (
                      <li key={addr} className="flex items-center justify-between text-sm">
                        <a
                          href={explorerAccountUrl(addr)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[var(--text)] hover:text-[var(--accent)]"
                        >
                          {shortAddress(addr)}
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                        <span className="text-xs text-[var(--text-muted)]">Verified on-chain</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="mt-6 flex flex-col gap-2.5">
                {canContribute && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onChipIn(item);
                    }}
                    className="min-h-[48px] w-full rounded-[var(--radius-md)] px-5 py-3 text-base font-semibold text-white transition-colors hover:bg-[var(--accent-hover)]"
                    style={{ backgroundColor: "var(--accent)" }}
                  >
                    Chip in ({formatXlm(remainingStroops(item))} left)
                  </button>
                )}

                {canClaim && (
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => onClaim(item)}
                    className="min-h-[48px] w-full rounded-[var(--radius-md)] px-5 py-3 text-base font-semibold text-white transition-colors hover:bg-[#A3134C] disabled:opacity-60"
                    style={{ backgroundColor: "var(--accent)" }}
                  >
                    {busyAction === "claim"
                      ? "Claiming on Stellar…"
                      : `Claim ${formatXlm(item.fundedStroops)}`}
                  </button>
                )}

                {canRefund && (
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => onRefund(item)}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[var(--radius-md)] px-5 py-3 text-base font-semibold text-white transition-colors disabled:opacity-60"
                    style={{ backgroundColor: "var(--danger)" }}
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    {busyAction === "refund" ? "Refunding all contributors…" : "Refund all contributors"}
                  </button>
                )}
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
