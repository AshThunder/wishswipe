import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Clock, Info, Users } from "lucide-react";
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
import { BowMark, CATEGORY_THEME } from "./GiftArtwork";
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

/** Peek positions for the cards behind the top card: offset, scaled, slightly rotated. */
const STACK = [
  { x: 0, y: 0, scale: 1, rot: 0 },
  { x: 22, y: 22, scale: 0.95, rot: 4.5 },
  { x: -24, y: 42, scale: 0.9, rot: -5 },
];

function buzz(pattern: number | number[]) {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(pattern);
    } catch {
      // haptics are optional
    }
  }
}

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
  const [flyOut, setFlyOut] = useState(false);
  const startRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const passedThreshold = useRef(false);

  const theme = CATEGORY_THEME[item.category];
  const pct = percentFunded(item);
  const rem = remainingStroops(item);
  const expired = isExpired(item);
  const isOwner = Boolean(currentAddress && currentAddress === item.owner);
  const isFunded = item.status === "Funded" || item.status === "Claimed" || pct >= 100;

  // Optional subtle haptics when the funded celebration lands
  const celebrated = useRef(false);
  useEffect(() => {
    if (isFlipped && isTop && !celebrated.current) {
      celebrated.current = true;
      buzz([18, 40, 18, 40, 60]);
    }
  }, [isFlipped, isTop]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isTop || isFlipped) return;
    if ((e.target as HTMLElement).closest("button, a")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    startRef.current = { x: e.clientX, y: e.clientY, time: performance.now() };
    passedThreshold.current = false;
    setDrag({ x: 0, y: 0, active: true });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!startRef.current || !drag.active) return;
    const dx = e.clientX - startRef.current.x;
    const dy = (e.clientY - startRef.current.y) * 0.35;
    const over = Math.abs(dx) >= SWIPE_THRESHOLD;
    if (over !== passedThreshold.current) {
      passedThreshold.current = over;
      if (over) buzz(8);
    }
    setDrag({ x: dx, y: dy, active: true });
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!startRef.current) return;
    const dt = Math.max(1, performance.now() - startRef.current.time);
    const dx = e.clientX - startRef.current.x;
    const velocity = Math.abs(dx) / dt;
    startRef.current = null;

    if (dx <= -SWIPE_THRESHOLD || (dx < -45 && velocity > 0.45)) {
      setFlyOut(true);
      setDrag({ x: -520, y: 60, active: false });
      window.setTimeout(() => {
        setFlyOut(false);
        setDrag({ x: 0, y: 0, active: false });
        onSwipeLeft();
      }, 230);
      return;
    }

    if (dx >= SWIPE_THRESHOLD || (dx > 45 && velocity > 0.45)) {
      // Spring back into place and open the chip-in sheet
      setDrag({ x: 0, y: 0, active: false });
      onSwipeRight();
      return;
    }

    setDrag({ x: 0, y: 0, active: false });
  };

  const rightStamp = drag.active && drag.x > 14 ? Math.min(1, (drag.x - 14) / 78) : 0;
  const leftStamp = drag.active && drag.x < -14 ? Math.min(1, (-drag.x - 14) / 78) : 0;
  const tint = Math.max(rightStamp, leftStamp);

  const stack = STACK[Math.min(stackIndex, STACK.length - 1)];
  const rotation = isTop ? drag.x * 0.085 : stack.rot;

  const outerTransform = isTop
    ? `translate3d(${drag.x}px, ${drag.y}px, 0) rotate(${rotation}deg)`
    : `translate3d(${stack.x}px, ${stack.y}px, 0) rotate(${stack.rot}deg) scale(${stack.scale})`;

  const transitionStyle = drag.active
    ? "none"
    : flyOut
      ? "transform 230ms cubic-bezier(0.4, 0, 1, 1), opacity 230ms ease-in"
      : "transform 520ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 220ms ease";

  const statusLabel =
    item.status === "Claimed"
      ? "Claimed by owner"
      : item.status === "Refunded"
        ? "Refunded"
        : item.status === "Funded"
          ? "Fully funded"
          : expired
            ? "Deadline passed"
            : timeRemainingLabel(item.deadline);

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
      aria-hidden={!isTop}
    >
      <div className={`card-flip-inner ${isFlipped ? "is-flipped" : ""}`}>
        {/* FRONT FACE */}
        <article
          className="card-face flex flex-col justify-between overflow-hidden rounded-[var(--radius-lg)] border-[3px] p-5 sm:p-6"
          style={{
            backgroundColor: theme.card,
            borderColor: "#2B1530",
            boxShadow: isTop ? "var(--shadow-card)" : "var(--shadow-deck)",
            cursor: isTop && !isFlipped ? (drag.active ? "grabbing" : "grab") : "default",
          }}
          aria-label={`Wishlist item: ${item.title}`}
        >
          {/* Drag tint: chip-in raspberry or skip plum wash */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundColor: drag.x >= 0 ? "#C2185B" : "#4C3A56",
              opacity: tint * 0.16,
            }}
          />
          {/* Gift-wrap ribbon stripe along the top edge */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-0 right-0 top-0 h-2.5"
            style={{ backgroundColor: theme.strong }}
          />

          {/* Dynamic swipe stamps with coloured glow */}
          {rightStamp > 0 && (
            <div
              aria-hidden="true"
              className="stamp-pop pointer-events-none absolute left-5 top-8 z-20 rounded-[14px] border-[4px] px-3.5 py-1 font-display text-2xl font-bold tracking-wide"
              style={{
                borderColor: "#C2185B",
                color: "#C2185B",
                backgroundColor: "#FFFFFF",
                opacity: rightStamp,
                transform: `rotate(-14deg) scale(${0.85 + rightStamp * 0.15})`,
                boxShadow: `0 0 0 ${4 + rightStamp * 8}px rgba(194, 24, 91, ${0.22 * rightStamp}), 0 6px 18px rgba(194, 24, 91, ${0.35 * rightStamp})`,
              }}
            >
              CHIP IN
            </div>
          )}
          {leftStamp > 0 && (
            <div
              aria-hidden="true"
              className="stamp-pop pointer-events-none absolute right-5 top-8 z-20 rounded-[14px] border-[4px] px-3.5 py-1 font-display text-2xl font-bold tracking-wide"
              style={{
                borderColor: "#4C3A56",
                color: "#4C3A56",
                backgroundColor: "#FFFFFF",
                opacity: leftStamp,
                transform: `rotate(14deg) scale(${0.85 + leftStamp * 0.15})`,
                boxShadow: `0 0 0 ${4 + leftStamp * 8}px rgba(76, 58, 86, ${0.2 * leftStamp}), 0 6px 18px rgba(76, 58, 86, ${0.3 * leftStamp})`,
              }}
            >
              SKIP
            </div>
          )}

          {/* Top bar */}
          <div className="relative mt-1.5 flex items-center justify-between gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-xs font-semibold"
              style={{
                backgroundColor: "#FFFFFF",
                borderColor: "#2B1530",
                color: item.status === "Refunded" || (expired && item.status === "Active") ? "#9F1239" : "#2B1530",
              }}
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {statusLabel}
            </span>

            <button
              type="button"
              onClick={onOpenDetail}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border-2 transition-transform hover:-rotate-6"
              style={{ borderColor: "#2B1530", backgroundColor: "#FFFFFF", color: "#2B1530" }}
              aria-label={`Inspect details for ${item.title}`}
              tabIndex={isTop ? 0 : -1}
            >
              <Info className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Progress ring + big original illustration */}
          <div className="relative my-2 flex flex-col items-center justify-center pb-2">
            <ProgressRing percent={pct} category={item.category} isFunded={isFunded} size={216} />
          </div>

          {/* Title & funding numbers */}
          <div className="relative space-y-3">
            <div>
              <h2 className="font-display text-[26px] font-semibold leading-[1.08] text-[var(--text)] sm:text-[28px]">
                {item.title}
              </h2>
              <p className="mt-1 text-sm" style={{ color: theme.ink }}>
                For {shortAddress(item.owner)}
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-semibold tabular-nums text-[var(--text)]">
                  {formatXlm(item.fundedStroops)} of {formatXlm(item.priceStroops)}
                </span>
                <span className="font-medium tabular-nums" style={{ color: theme.ink }}>
                  {rem > 0n ? `${formatXlm(rem)} left` : "Goal met"}
                </span>
              </div>
              <div
                className="h-3.5 w-full overflow-hidden rounded-full border-2"
                style={{ backgroundColor: "#FFFFFF", borderColor: "#2B1530" }}
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: isFunded ? "#C2185B" : theme.strong,
                    transition: "width 700ms cubic-bezier(0.34, 1.4, 0.64, 1)",
                  }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs font-medium" style={{ color: theme.ink }}>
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

        {/* BACK FACE: FUNDED celebration, styled as wrapped gift paper */}
        <article
          className="card-face card-face-back flex flex-col items-center justify-between overflow-hidden rounded-[var(--radius-lg)] border-[3px] p-5 text-center sm:p-6"
          style={{
            backgroundColor: "#FFE0EC",
            borderColor: "#2B1530",
            boxShadow: "var(--shadow-card)",
          }}
          aria-label={`${item.title} is 100% funded`}
        >
          {/* Wrapping ribbons */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1/2 w-7 -translate-x-1/2 border-x-2" style={{ backgroundColor: "#FFC93C", borderColor: "#2B1530" }} />
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[38%] h-7 border-y-2" style={{ backgroundColor: "#FFC93C", borderColor: "#2B1530" }} />

          <div className="relative flex w-full items-center justify-between">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-xs font-semibold"
              style={{ backgroundColor: "#FFFFFF", borderColor: "#2B1530", color: "#2B1530" }}
            >
              100% funded on Stellar
            </span>
            <span
              className="rounded-full border-2 px-2.5 py-1 text-xs font-semibold tabular-nums"
              style={{ backgroundColor: "#FFFFFF", borderColor: "#2B1530", color: "#2B1530" }}
            >
              Gift #{item.id}
            </span>
          </div>

          <div className="relative flex flex-col items-center">
            <div className="bow-reveal -mb-4">
              <BowMark className="h-[68px] w-[104px]" />
            </div>
            {/* Rubber-stamp FUNDED seal */}
            <div
              className="stamp-seal relative rounded-full border-[5px] px-6 py-3"
              style={{
                borderColor: "#C2185B",
                backgroundColor: "#FFFFFF",
                transform: "rotate(-7deg)",
                boxShadow: "0 0 0 4px #FFE0EC, 0 0 0 7px #C2185B",
              }}
            >
              <span className="block font-display text-[40px] font-bold leading-none tracking-[0.04em]" style={{ color: "#C2185B" }}>
                FUNDED
              </span>
              <span className="mt-1 block text-[11px] font-semibold" style={{ color: "#7A1F3D" }}>
                exactly {formatXlm(item.priceStroops)}
              </span>
            </div>
            <div
              className="mt-5 rounded-[14px] border-2 px-4 py-2"
              style={{ backgroundColor: "#FFFFFF", borderColor: "#2B1530" }}
            >
              <h2 className="font-display text-xl font-semibold leading-tight text-[var(--text)]">{item.title}</h2>
              <p className="mt-0.5 text-sm text-[var(--text-muted)]">Everyone chipped in. Nobody overpaid.</p>
            </div>
          </div>

          <div className="relative w-full space-y-2.5">
            {lastFundedTxHash && (
              <a
                href={explorerTxUrl(lastFundedTxHash)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-[14px] border-2 px-4 py-2 text-sm font-semibold transition-colors hover:bg-[var(--surface-subtle)]"
                style={{ borderColor: "#2B1530", backgroundColor: "#FFFFFF", color: "#2B1530" }}
                tabIndex={isFlipped ? 0 : -1}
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
                className="btn-chunky min-h-[48px] w-full rounded-[16px] border-2 px-5 py-3 text-base font-semibold text-white disabled:opacity-60"
                style={{ backgroundColor: "var(--accent)", borderColor: "#2B1530" }}
                tabIndex={isFlipped ? 0 : -1}
              >
                {claiming ? "Claiming pot on Stellar…" : `Claim ${formatXlm(item.priceStroops)}`}
              </button>
            ) : (
              <button
                type="button"
                onClick={onNextAfterFunded}
                className="btn-chunky min-h-[48px] w-full rounded-[16px] border-2 px-5 py-3 text-base font-semibold text-white"
                style={{ backgroundColor: "#2B1530", borderColor: "#2B1530" }}
                tabIndex={isFlipped ? 0 : -1}
              >
                {item.status === "Claimed" ? "Pot claimed, next gift" : "Next gift in deck"}
              </button>
            )}
          </div>
        </article>
      </div>
    </div>
  );
}
