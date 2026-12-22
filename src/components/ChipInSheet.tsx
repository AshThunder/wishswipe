import { useEffect, useState } from "react";
import { Dialog } from "radix-ui";
import { ShieldAlert, X } from "lucide-react";
import {
  type WishItem,
  formatXlm,
  remainingStroops,
  stroopsToXlm,
  xlmToStroops,
} from "../lib/types";
import { simulateOverpayGuard } from "../lib/stellar";

interface ChipInSheetProps {
  item: WishItem | null;
  signerLabel: string;
  signerAddress: string;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (amountStroops: bigint) => Promise<void>;
}

export function ChipInSheet({
  item,
  signerLabel,
  signerAddress,
  submitting,
  error,
  onClose,
  onSubmit,
}: ChipInSheetProps) {
  const [amountInput, setAmountInput] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [overpayProof, setOverpayProof] = useState<string | null>(null);
  const [testingCap, setTestingCap] = useState(false);

  const rem = item ? remainingStroops(item) : 0n;
  const remXlm = stroopsToXlm(rem);

  useEffect(() => {
    if (item) {
      const defaultPick = Math.min(10, remXlm);
      setAmountInput(defaultPick > 0 ? String(Number(defaultPick.toFixed(2))) : "");
      setFieldError(null);
      setOverpayProof(null);
    }
  }, [item, remXlm]);

  const validate = (val: string): bigint | null => {
    const stroops = xlmToStroops(val);
    if (!stroops) {
      setFieldError("Enter a positive XLM amount (up to 7 decimals).");
      return null;
    }
    if (stroops > rem) {
      setFieldError(
        `Only ${formatXlm(rem)} remains on this gift. The escrow contract blocks overpaying.`
      );
      return null;
    }
    setFieldError(null);
    return stroops;
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!item || submitting) return;
    const stroops = validate(amountInput);
    if (!stroops) return;
    await onSubmit(stroops);
  };

  const handleTestOverpay = async () => {
    if (!item || testingCap) return;
    setTestingCap(true);
    setOverpayProof(null);
    try {
      const tooMuch = rem + 5_0000000n;
      const msg = await simulateOverpayGuard({
        publicKey: signerAddress,
        itemId: item.id,
        overpayStroops: tooMuch,
      });
      setOverpayProof(msg);
    } catch (err) {
      setOverpayProof(err instanceof Error ? err.message : "Could not simulate overpay.");
    } finally {
      setTestingCap(false);
    }
  };

  const quickAmounts = [5, 10, 20].filter((n) => n < remXlm);

  return (
    <Dialog.Root open={Boolean(item)} onOpenChange={(open) => !open && !submitting && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="animate-overlay-in fixed inset-0 z-40 bg-[#0F172A]/45" />
        <Dialog.Content
          className="animate-sheet-in fixed left-1/2 top-1/2 z-50 w-[calc(100%-32px)] max-w-[440px] -translate-x-1/2 -translate-y-1/2 rounded-[var(--radius-lg)] border p-6"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--line)",
            boxShadow: "var(--shadow-card)",
          }}
        >
          {item && (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Dialog.Title className="font-display text-2xl font-semibold text-[var(--text)]">
                    Chip in on {item.title}
                  </Dialog.Title>
                  <Dialog.Description className="mt-1 text-sm text-[var(--text-muted)]">
                    Signing as <strong className="text-[var(--text)]">{signerLabel}</strong> on Stellar Testnet.
                  </Dialog.Description>
                </div>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    disabled={submitting}
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-colors hover:bg-[var(--surface-subtle)]"
                    style={{ borderColor: "var(--line)", color: "var(--text-muted)" }}
                    aria-label="Close chip-in dialog"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </Dialog.Close>
              </div>

              <div
                className="mt-4 flex items-center justify-between rounded-[var(--radius-md)] px-4 py-3 text-sm"
                style={{ backgroundColor: "var(--surface-subtle)" }}
              >
                <span className="text-[var(--text-muted)]">Remaining to fund</span>
                <span className="font-semibold tabular-nums text-[var(--text)]">
                  {formatXlm(rem)} of {formatXlm(item.priceStroops)}
                </span>
              </div>

              <form onSubmit={handleConfirm} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="chip-in-amount"
                    className="block text-sm font-medium text-[var(--text)]"
                  >
                    Amount in XLM
                  </label>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {quickAmounts.map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => {
                          setAmountInput(String(n));
                          setFieldError(null);
                        }}
                        className="min-h-[44px] rounded-[var(--radius-sm)] border px-3.5 text-sm font-medium tabular-nums transition-colors hover:bg-[var(--surface-subtle)]"
                        style={{
                          borderColor:
                            amountInput === String(n) ? "var(--accent)" : "var(--line)",
                          backgroundColor:
                            amountInput === String(n) ? "var(--accent-soft)" : "var(--surface)",
                          color: "var(--text)",
                        }}
                      >
                        {n} XLM
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setAmountInput(String(Number(remXlm.toFixed(7))));
                        setFieldError(null);
                      }}
                      className="min-h-[44px] rounded-[var(--radius-sm)] border px-3.5 text-sm font-semibold tabular-nums transition-colors"
                      style={{
                        borderColor: "var(--funded)",
                        backgroundColor: "var(--funded-soft)",
                        color: "#1E40AF",
                      }}
                    >
                      Fill remaining ({formatXlm(rem)})
                    </button>
                  </div>

                  <input
                    id="chip-in-amount"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={amountInput}
                    onChange={(e) => {
                      setAmountInput(e.target.value);
                      if (fieldError) validate(e.target.value);
                    }}
                    onBlur={() => validate(amountInput)}
                    aria-invalid={Boolean(fieldError)}
                    aria-describedby={fieldError ? "chip-in-error" : undefined}
                    placeholder="10"
                    className="mt-3 min-h-[48px] w-full rounded-[var(--radius-sm)] border px-3.5 text-base tabular-nums text-[var(--text)]"
                    style={{
                      borderColor: fieldError ? "var(--danger)" : "var(--line)",
                      backgroundColor: "var(--surface)",
                    }}
                  />
                  {fieldError && (
                    <p id="chip-in-error" className="mt-1.5 text-sm text-[var(--danger)]">
                      {fieldError}
                    </p>
                  )}
                </div>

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
                  {submitting
                    ? "Signing & confirming on Stellar…"
                    : `Chip in ${amountInput || "0"} XLM`}
                </button>
              </form>

              <div className="mt-4 pt-3">
                <button
                  type="button"
                  onClick={handleTestOverpay}
                  disabled={testingCap || submitting}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[var(--radius-sm)] border px-3 text-xs font-medium transition-colors hover:bg-[var(--surface-subtle)]"
                  style={{ borderColor: "var(--line)", color: "var(--text-muted)" }}
                >
                  <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                  {testingCap
                    ? "Simulating overpay on Soroban…"
                    : `Test overpay guard (+5 XLM over cap)`}
                </button>
                {overpayProof && (
                  <p
                    className="mt-2 rounded-[var(--radius-sm)] p-2.5 text-xs"
                    style={{ backgroundColor: "var(--surface-subtle)", color: "var(--text)" }}
                  >
                    {overpayProof}
                  </p>
                )}
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
