import { useState } from "react";
import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import { type GiftCategory, xlmToStroops } from "../lib/types";
import { CATEGORY_LABELS, GiftArtwork } from "./GiftArtwork";

interface AddWishSheetProps {
  open: boolean;
  signerLabel: string;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onCreate: (input: {
    title: string;
    category: GiftCategory;
    priceStroops: bigint;
    deadlineSec: number;
  }) => Promise<void>;
}

const CATEGORIES: GiftCategory[] = [
  "audio",
  "kitchen",
  "desk",
  "camera",
  "vinyl",
  "travel",
  "books",
  "tickets",
];

const DEADLINE_OPTIONS = [
  { label: "3 days", seconds: 3 * 86_400 },
  { label: "7 days", seconds: 7 * 86_400 },
  { label: "14 days", seconds: 14 * 86_400 },
  { label: "30 days", seconds: 30 * 86_400 },
];

export function AddWishSheet({
  open,
  signerLabel,
  submitting,
  error,
  onClose,
  onCreate,
}: AddWishSheetProps) {
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("25");
  const [category, setCategory] = useState<GiftCategory>("audio");
  const [durationSec, setDurationSec] = useState(14 * 86_400);
  const [titleErr, setTitleErr] = useState<string | null>(null);
  const [priceErr, setPriceErr] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const cleanTitle = title.trim();
    if (!cleanTitle || cleanTitle.length > 80) {
      setTitleErr("Give your gift a title (1 to 80 characters).");
      return;
    }
    setTitleErr(null);

    const stroops = xlmToStroops(price);
    if (!stroops) {
      setPriceErr("Enter a positive target price in XLM.");
      return;
    }
    setPriceErr(null);

    const deadlineSec = Math.floor(Date.now() / 1000) + durationSec;
    await onCreate({ title: cleanTitle, category, priceStroops: stroops, deadlineSec });
    setTitle("");
    setPrice("25");
  };

  return (
    <Dialog.Root open={open} onOpenChange={(isOpen) => !isOpen && !submitting && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="animate-overlay-in fixed inset-0 z-40 bg-[#0F172A]/45" />
        <Dialog.Content
          className="animate-sheet-in fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[calc(100%-32px)] max-w-[480px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[var(--radius-lg)] border p-6"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--line)",
            boxShadow: "var(--shadow-card)",
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="font-display text-2xl font-semibold text-[var(--text)]">
                Add a gift to the deck
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-[var(--text-muted)]">
                Creates an escrow item owned by <strong className="text-[var(--text)]">{signerLabel}</strong>.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                disabled={submitting}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-colors hover:bg-[var(--surface-subtle)]"
                style={{ borderColor: "var(--line)", color: "var(--text-muted)" }}
                aria-label="Close add gift dialog"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="wish-title" className="block text-sm font-medium text-[var(--text)]">
                Gift title
              </label>
              <input
                id="wish-title"
                type="text"
                maxLength={80}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (titleErr) setTitleErr(null);
                }}
                placeholder="Noise-canceling earbuds"
                aria-invalid={Boolean(titleErr)}
                aria-describedby={titleErr ? "wish-title-err" : undefined}
                className="mt-1.5 min-h-[48px] w-full rounded-[var(--radius-sm)] border px-3.5 text-base text-[var(--text)]"
                style={{
                  borderColor: titleErr ? "var(--danger)" : "var(--line)",
                  backgroundColor: "var(--surface)",
                }}
              />
              {titleErr && (
                <p id="wish-title-err" className="mt-1 text-sm text-[var(--danger)]">
                  {titleErr}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="wish-price" className="block text-sm font-medium text-[var(--text)]">
                  Target price (XLM)
                </label>
                <input
                  id="wish-price"
                  type="text"
                  inputMode="decimal"
                  value={price}
                  onChange={(e) => {
                    setPrice(e.target.value);
                    if (priceErr) setPriceErr(null);
                  }}
                  placeholder="25"
                  aria-invalid={Boolean(priceErr)}
                  aria-describedby={priceErr ? "wish-price-err" : undefined}
                  className="mt-1.5 min-h-[48px] w-full rounded-[var(--radius-sm)] border px-3.5 text-base tabular-nums text-[var(--text)]"
                  style={{
                    borderColor: priceErr ? "var(--danger)" : "var(--line)",
                    backgroundColor: "var(--surface)",
                  }}
                />
                {priceErr && (
                  <p id="wish-price-err" className="mt-1 text-sm text-[var(--danger)]">
                    {priceErr}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="wish-deadline" className="block text-sm font-medium text-[var(--text)]">
                  Funding window
                </label>
                <select
                  id="wish-deadline"
                  value={durationSec}
                  onChange={(e) => setDurationSec(Number(e.target.value))}
                  className="mt-1.5 min-h-[48px] w-full rounded-[var(--radius-sm)] border px-3 text-base text-[var(--text)]"
                  style={{ borderColor: "var(--line)", backgroundColor: "var(--surface)" }}
                >
                  {DEADLINE_OPTIONS.map((opt) => (
                    <option key={opt.label} value={opt.seconds}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <fieldset>
              <legend className="text-sm font-medium text-[var(--text)]">Card illustration</legend>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {CATEGORIES.map((cat) => {
                  const selected = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      aria-pressed={selected}
                      className="flex min-h-[68px] flex-col items-center justify-center rounded-[var(--radius-sm)] border p-2 transition-colors"
                      style={{
                        borderColor: selected ? "var(--accent)" : "var(--line)",
                        backgroundColor: selected ? "var(--accent-soft)" : "var(--surface)",
                      }}
                      title={CATEGORY_LABELS[cat]}
                    >
                      <GiftArtwork category={cat} className="h-10 w-10" />
                      <span className="mt-1 text-[11px] font-medium capitalize text-[var(--text)]">
                        {cat}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {error && (
              <div
                role="alert"
                className="rounded-[var(--radius-sm)] p-3 text-sm"
                style={{ backgroundColor: "var(--danger-soft)", color: "#9F1239" }}
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="min-h-[48px] w-full rounded-[var(--radius-md)] px-5 py-3 text-base font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
              style={{ backgroundColor: "var(--accent)" }}
            >
              {submitting ? "Adding wish on Stellar…" : "Create wishlist item"}
            </button>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
