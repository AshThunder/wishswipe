import { useState } from "react";
import { ArrowUpRight, Check, Copy, Loader2, Plus, RefreshCw, RotateCcw } from "lucide-react";
import { explorerAccountUrl } from "../lib/stellar";
import { shortAddress } from "../lib/types";
import type { VisitorWallet } from "../lib/visitor-wallet";

export type VisitorWalletStatus = "idle" | "creating" | "funding" | "ready" | "failed";

interface DemoWalletPanelProps {
  wallet: VisitorWallet | null;
  status: VisitorWalletStatus;
  statusText: string | null;
  fallbackReason: string | null;
  onGenerate: () => void;
  onRetryFunding: () => void;
  onReset: () => void;
}

export function DemoWalletPanel({
  wallet,
  status,
  statusText,
  fallbackReason,
  onGenerate,
  onRetryFunding,
  onReset,
}: DemoWalletPanelProps) {
  const [copied, setCopied] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const busy = status === "creating" || status === "funding";

  const copyAddress = async () => {
    if (!wallet) return;
    try {
      await navigator.clipboard.writeText(wallet.publicKey);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const note = (
    <p className="mt-2 text-xs leading-snug text-[var(--text-muted)]">
      Testnet-only demo key, kept in this browser. Don’t send real funds to it.
    </p>
  );

  return (
    <section
      aria-label="Your demo wallet"
      className="mt-4 w-full max-w-[440px] rounded-[var(--radius-md)] border-2 px-3.5 py-3 text-left"
      style={{ backgroundColor: "var(--surface)", borderColor: "#2B1530" }}
    >
      {!wallet && !busy && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1 basis-[220px]">
            <p className="font-display text-base font-semibold text-[var(--text)]">Want your own address?</p>
            <p className="text-sm text-[var(--text-muted)]">
              Generate a demo wallet just for you. It’s funded free on Stellar Testnet.
            </p>
          </div>
          <button
            type="button"
            onClick={onGenerate}
            className="btn-chunky inline-flex min-h-[44px] items-center gap-1.5 rounded-full border-2 px-4 text-sm font-semibold text-white"
            style={{ backgroundColor: "var(--accent)", borderColor: "#2B1530" }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Generate demo wallet
          </button>
        </div>
      )}

      {busy && (
        <div className="flex items-center gap-2.5 py-1" role="status" aria-live="polite">
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--accent)]" aria-hidden="true" />
          <span className="text-sm font-medium text-[var(--text)]">
            {statusText ?? (status === "creating" ? "Creating your demo wallet…" : "Funding it with Friendbot…")}
          </span>
        </div>
      )}

      {wallet && !busy && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="text-xs font-medium text-[var(--text-muted)]">Your demo wallet</span>
              <code
                className="rounded-[8px] border px-2 py-0.5 font-mono text-sm font-medium tabular-nums text-[var(--text)]"
                style={{ backgroundColor: "var(--surface-subtle)", borderColor: "var(--line)" }}
                title={wallet.publicKey}
              >
                {shortAddress(wallet.publicKey)}
              </code>
              <span
                className="inline-flex items-center gap-1 text-xs font-medium"
                style={{ color: wallet.funded ? "#0F6B4F" : "var(--danger)" }}
              >
                <span
                  aria-hidden="true"
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: wallet.funded ? "#0F6B4F" : "var(--danger)" }}
                />
                {wallet.funded ? "Funded" : "Not funded"}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={copyAddress}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-full border px-2.5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-subtle)]"
                style={{ borderColor: "var(--line)" }}
                aria-label={copied ? "Address copied" : "Copy demo wallet address"}
              >
                {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                {copied ? "Copied" : "Copy"}
              </button>
              <a
                href={explorerAccountUrl(wallet.publicKey)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[36px] items-center gap-1 rounded-full border px-2.5 text-xs font-semibold text-[var(--text)] no-underline hover:bg-[var(--surface-subtle)]"
                style={{ borderColor: "var(--line)" }}
              >
                Stellar Expert
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          {(status === "failed" || !wallet.funded) && (
            <div
              role="alert"
              className="mt-2.5 rounded-[10px] border px-3 py-2 text-sm"
              style={{ backgroundColor: "var(--danger-soft)", borderColor: "#F3B8C6", color: "var(--text)" }}
            >
              <p>{fallbackReason ?? statusText ?? "This demo wallet isn’t funded yet. Retry to fund it with Friendbot."}</p>
              <button
                type="button"
                onClick={onRetryFunding}
                className="mt-2 inline-flex min-h-[36px] items-center gap-1.5 rounded-full border-2 px-3 text-xs font-semibold"
                style={{ borderColor: "#2B1530", backgroundColor: "#FFFFFF", color: "var(--text)" }}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry funding
              </button>
            </div>
          )}

          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {confirmNew ? (
              <>
                <span className="text-xs text-[var(--text-muted)]">Replace this wallet? Its key is erased from this browser.</span>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmNew(false);
                    onGenerate();
                  }}
                  className="inline-flex min-h-[36px] items-center rounded-full border-2 px-3 text-xs font-semibold text-white"
                  style={{ borderColor: "#2B1530", backgroundColor: "var(--accent)" }}
                >
                  Yes, new wallet
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmNew(false)}
                  className="inline-flex min-h-[36px] items-center rounded-full px-2.5 text-xs font-semibold text-[var(--text-muted)]"
                >
                  Keep it
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setConfirmNew(true)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-subtle)]"
                  style={{ borderColor: "var(--line)" }}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  New wallet
                </button>
                <button
                  type="button"
                  onClick={onReset}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--surface-subtle)]"
                  style={{ borderColor: "var(--line)" }}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset
                </button>
              </>
            )}
          </div>
        </>
      )}

      {!wallet && !busy && status === "failed" && statusText && (
        <p role="alert" className="mt-2 text-sm text-[var(--danger)]">
          {statusText}
        </p>
      )}

      {note}
    </section>
  );
}
