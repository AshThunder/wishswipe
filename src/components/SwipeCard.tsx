import { useRef, useState } from "react";
import { ArrowUpRight, CheckCircle2, Clock, Gift, Info, Users } from "lucide-react";
import {
  type WishItem,
  formatXlm,
  isExpired,
  percentFunded,
  remainingStroops,
  shortAddress,
  timeRemainingLabel,
} from "../lib/types";
import { explorerTxUrl } from "../lib/stellar";
import { ProgressRing } from "./ProgressRing";

interface SwipeCardProps {
  item: WishItem;
  isTop: boolean;
  stackIndex: number;
  isFlipped: boolean;
  lastFundedTxHash?: string;
  currentAddress?: string;
  claiming?: boolean;
  onSwipeLeft: () => void;
  onSwipeRight: () => void;
  onOpenDetail: () => void;
  onClaim: () => void;
  onNextAfterFunded: () => void;
}

const SWIPE_THRESHOLD = 92;

export function SwipeCard({
  item,
  isTop,
  stackIndex,
  isFlipped,
  lastFundedTxHash,
  currentAddress,
  claiming = false,
  onSwipeLeft,
  onSwipeRight,
  onOpenDetail,
  onClaim,
  onNextAfterFunded,
}: SwipeCardProps) {
  const [drag, setDrag] = useState({ x: 0, y: 0, active: false });
  const [flyOut, setFlyOut] = useState<"left" | "right" | null>(null);
  const startRef = useRef<{ x: number; y: number; time: number; pointerId: number } | null>(null);

  const pct = percentFunded(item);
  const rem = remainingStroops(item);
  const expired = isExpired(item);
  const isOwner = Boolean(currentAddress && currentAddress === item.owner);
  const isFunded = item.status === "Funded" || item.status === "Claimed" || pct >= 100;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isTop || isFlipped) return;
    if ((e.target as HTMLElement).closest("button, a")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    startRef.current = { x: e.clientX, y: e.clientY, time: performance.now(), pointerId: e.pointerId };
    setDrag({ x: 0, y: 0, active: true });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!startRef.current || !drag.active) return;
    const dx = e.clientX - startRef.current.x;
    const dy = (e.clientY - startRef.current.y) * 0.35;
    setDrag({ x: dx, y: dy, active: true });
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!startRef.current) return;
    const dt = Math.max(1, performance.now() - startRef.current.time);
    const dx = e.clientX - startRef.current.x;
    const velocity = Math.abs(dx) / dt;
    startRef.current = null;

    if (dx <= -SWIPE_THRESHOLD || (dx < -45 && velocity > 0.45)) {
      setFlyOut("left");
      setDrag({ x: -420, y: 20, active: false });
      window.setTimeout(() => {
        setFlyOut(null);
        setDrag({ x: 0, y: 0, active: false });
        onSwipeLeft();
      }, 210);
      return;
    }

    if (dx >= SWIPE_THRESHOLD || (dx > 45 && velocity > 0.45)) {
      // Snap gently back and open chip-in sheet (or claim if already funded)
      setDrag({ x: 0, y: 0, active: false });
      onSwipeRight();
      return;
    }

    setDrag({ x: 0, y: 0, active: false });
  };

  const rightStampOpacity = drag.active && drag.x > 20 ? Math.min(1, (drag.x - 20) / 80) : 0;
  const leftStampOpacity = drag.active && drag.x < -20 ? Math.min(1, (-drag.x - 20) / 80) : 0;

  const stackScale = stackIndex === 0 ? 1 : stackIndex === 1 ? 0.96 : 0.92;
  const stackOffsetY = stackIndex === 0 ? 0 : stackIndex === 1 ? 10 : 20;
  const rotation = isTop ? drag.x * 0.045 : 0;

  const outerTransform = isTop
    ? `translate3d(${drag.x}px, ${drag.y}px, 0) rotate(${rotation}deg)`
    : `translate3d(0, ${stackOffsetY}px, 0) scale(${stackScale})`;

  const transitionStyle = drag.active
    ? "none"
    : flyOut
      ? "transform 200ms ease-in, opacity 200ms ease-in"
      : "transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease";

  return (
    <div
      className="card-flip-scene absolute inset-0 touch-pan-y select-none"
      style={{
        zIndex: 20 - stackIndex,
        transform: outerTransform,
        opacity: flyOut ? 0 : stackIndex > 2 ? 0 : 1,
        transition: transitionStyle,
        pointerEvents: isTop ? "auto" : "none",
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
    >
      <div className={`card-flip-inner ${isFlipped ? "is-flipped" : ""}`}>
        {/* FRONT FACE */}
        <article
          className="card-face flex flex-col justify-between rounded-[var(--radius-lg)] border p-6"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--line)",
            boxShadow: isTop ? "var(--shadow-card)" : "var(--shadow-deck)",
          }}
          aria-label={`Wishlist item: ${item.title}`}
        >
          {/* Dynamic Swipe Stamps */}
          {rightStampOpacity > 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-5 top-5 z-20 rounded-[var(--radius-sm)] border-[3px] px-3 py-1 font-display text-lg font-semibold tracking-wide"
              style={{
                borderColor: "var(--accent)",
                color: "var(--accent)",
                backgroundColor: "var(--surface)",
                opacity: rightStampOpacity,
                transform: "rotate(-11deg)",
              }}
            >
              CHIP IN
            </div>
          )}
          {leftStampOpacity > 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-5 top-5 z-20 rounded-[var(--radius-sm)] border-[3px] px-3 py-1 font-display text-lg font-semibold tracking-wide"
              style={{
                borderColor: "var(--pass)",
                color: "var(--pass)",
                backgroundColor: "var(--surface)",
                opacity: leftStampOpacity,
                transform: "rotate(11deg)",
              }}
            >
              SKIP
            </div>
          )}

          {/* Top bar */}
          <div className="flex items-center justify-between gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
              style={{
                backgroundColor:
                  item.status === "Refunded" || (expired && item.status === "Active")
                    ? "var(--danger-soft)"
                    : isFunded
                      ? "var(--funded-soft)"
                      : "var(--surface-subtle)",
                color:
                  item.status === "Refunded" || (expired && item.status === "Active")
                    ? "#9F1239"
                    : isFunded
                      ? "#1E40AF"
                      : "var(--text-muted)",
              }}
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {item.status === "Claimed"
                ? "Claimed by owner"
                : item.status === "Refunded"
                  ? "Refunded"
                  : item.status === "Funded"
                    ? "Fully funded"
                    : timeRemainingLabel(item.deadline)}
            </span>

            <button
              type="button"
              onClick={onOpenDetail}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border transition-colors hover:bg-[var(--surface-subtle)]"
              style={{ borderColor: "var(--line)", color: "var(--text-muted)" }}
              aria-label={`Inspect details for ${item.title}`}
            >
              <Info className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Center progress ring + custom SVG gift illustration */}
          <div className="my-4 flex flex-col items-center justify-center">
            <ProgressRing percent={pct} category={item.category} isFunded={isFunded} size={172} />
          </div>

          {/* Title & funding numbers */}
          <div className="space-y-3">
            <div>
              <h2 className="font-display text-2xl font-semibold leading-tight text-[var(--text)]">
                {item.title}
              </h2>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                For {shortAddress(item.owner)}
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-semibold tabular-nums text-[var(--text)]">
                  {formatXlm(item.fundedStroops)} of {formatXlm(item.priceStroops)}
                </span>
                <span className="tabular-nums text-[var(--text-muted)]">
                  {rem > 0n ? `${formatXlm(rem)} left` : "Goal met"}
                </span>
              </div>
              <div
                className="h-2.5 w-full overflow-hidden rounded-full"
                style={{ backgroundColor: "var(--surface-subtle)" }}
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-full transition-[width] duration-300 ease-out"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: isFunded ? "var(--funded)" : "var(--accent)",
                  }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-1 text-xs text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                {item.contributors.length === 0
                  ? "Be the first to chip in"
                  : item.contributors.length === 1
                    ? "1 friend chipped in"
                    : `${item.contributors.length} friends chipped in`}
              </span>
              <span className="tabular-nums">Gift #{item.id}</span>
            </div>
          </div>
        </article>

        {/* BACK FACE — SIGNATURE "FUNDED" CELEBRATION REVEAL */}
        <article
          className="card-face card-face-back flex flex-col items-center justify-between rounded-[var(--radius-lg)] border-2 p-6 text-center"
          style={{
            backgroundColor: "var(--surface)",
            borderColor: "var(--funded)",
            boxShadow: "var(--shadow-card)",
          }}
          aria-label={`${item.title} is 100% funded`}
        >
          <div className="flex w-full items-center justify-between">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
              style={{ backgroundColor: "var(--funded-soft)", color: "#1E40AF" }}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              100% funded on Stellar
            </span>
            <span className="text-xs font-medium tabular-nums text-[var(--text-muted)]">
              Gift #{item.id}
            </span>
          </div>

          <div className="my-4 flex flex-col items-center gap-3">
            <div
              className="flex h-20 w-20 items-center justify-center rounded-full"
              style={{ backgroundColor: "var(--funded-soft)", color: "var(--funded)" }}
            >
              <Gift className="h-10 w-10" aria-hidden="true" />
            </div>
            <div
              className="inline-block rounded-[var(--radius-sm)] border-2 px-4 py-1 font-display text-2xl font-semibold tracking-wide"
              style={{
                borderColor: "var(--funded)",
                color: "var(--funded)",
                transform: "rotate(-3deg)",
              }}
            >
              FUNDED
            </div>
            <h2 className="font-display text-2xl font-semibold text-[var(--text)]">
              {item.title}
            </h2>
            <p className="max-w-[28ch] text-sm text-[var(--text-muted)]">
              The escrow pot hit{" "}
              <strong className="tabular-nums text-[var(--text)]">
                {formatXlm(item.priceStroops)}
              </strong>{" "}
              exactly. No one overpaid.
            </p>
          </div>

          <div className="w-full space-y-2.5">
            {lastFundedTxHash && (
              <a
                href={explorerTxUrl(lastFundedTxHash)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-[var(--radius-sm)] border px-4 py-2.5 text-sm font-medium transition-colors hover:bg-[var(--surface-subtle)]"
                style={{ borderColor: "var(--line)", color: "var(--text)" }}
              >
                View funding tx on Stellar Expert
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
            )}

            {item.status === "Funded" && isOwner ? (
              <button
                type="button"
                disabled={claiming}
                onClick={onClaim}
                className="min-h-[48px] w-full rounded-[var(--radius-md)] px-5 py-3 text-base font-semibold text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
                style={{ backgroundColor: "var(--accent)" }}
              >
                {claiming ? "Claiming pot on Stellar…" : `Claim ${formatXlm(item.priceStroops)}`}
              </button>
            ) : (
              <button
                type="button"
                onClick={onNextAfterFunded}
                className="min-h-[48px] w-full rounded-[var(--radius-md)] px-5 py-3 text-base font-semibold text-white transition-colors hover:bg-[#1E40AF]"
                style={{ backgroundColor: "var(--funded)" }}
              >
                {item.status === "Claimed" ? "Pot claimed — next gift" : "Next gift in deck"}
              </button>
            )}
          </div>
        </article>
      </div>
    </div>
  );
}
