import { useEffect, useRef, useState } from "react";
import type { GiftCategory } from "../lib/types";
import { CATEGORY_THEME, GiftArtwork } from "./GiftArtwork";

interface ProgressRingProps {
  percent: number;
  category: GiftCategory;
  isFunded: boolean;
  size?: number;
}

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Ease-out with a small overshoot so the ring "snaps" past its target and settles. */
function easeOutBack(t: number): number {
  const c1 = 1.25;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export function ProgressRing({ percent, category, isFunded, size = 212 }: ProgressRingProps) {
  const theme = CATEGORY_THEME[category];
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const target = Math.max(0, Math.min(100, percent));

  const [shown, setShown] = useState(target);
  const prevRef = useRef(target);

  useEffect(() => {
    const from = prevRef.current;
    prevRef.current = target;
    if (from === target || prefersReducedMotion()) {
      setShown(target);
      return;
    }
    const duration = 820;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setShown(from + (target - from) * easeOutBack(t));
      if (t < 1) raf = requestAnimationFrame(tick);
      else setShown(target);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  const drawn = Math.max(0, Math.min(104, shown));
  const offset = circumference - (Math.min(100, drawn) / 100) * circumference;

  return (
    <div
      className={`gift-hover relative inline-flex items-center justify-center select-none ${isFunded ? "ring-pop" : ""}`}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        role="img"
        aria-label={`${target}% funded`}
      >
        <circle cx={size / 2} cy={size / 2} r={radius} fill="#FFFFFF" stroke="#FFFFFF" strokeWidth={strokeWidth} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#2B1530"
          strokeOpacity="0.1"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={isFunded ? "#C2185B" : theme.strong}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <GiftArtwork category={category} className="w-[76%] h-[76%]" />
      </div>
      <span
        className="absolute -bottom-3 rounded-full border-[3px] px-3.5 py-0.5 font-display text-base font-semibold tabular-nums"
        style={{
          backgroundColor: isFunded ? "#C2185B" : "#FFFFFF",
          color: isFunded ? "#FFFFFF" : "#2B1530",
          borderColor: "#2B1530",
        }}
      >
        {target}%
      </span>
    </div>
  );
}
