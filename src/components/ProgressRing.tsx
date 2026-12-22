import type { GiftCategory } from "../lib/types";
import { GiftArtwork } from "./GiftArtwork";

interface ProgressRingProps {
  percent: number;
  category: GiftCategory;
  isFunded: boolean;
  size?: number;
}

export function ProgressRing({
  percent,
  category,
  isFunded,
  size = 164,
}: ProgressRingProps) {
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center select-none"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        role="img"
        aria-label={`${clamped}% funded`}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="var(--surface-subtle)"
          stroke="var(--line)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={isFunded ? "var(--funded)" : "var(--accent)"}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            transition: "stroke-dashoffset 420ms cubic-bezier(0.22, 1, 0.36, 1), stroke 240ms ease",
          }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <GiftArtwork category={category} className="w-24 h-24" />
      </div>
      <span
        className="absolute -bottom-2 px-3 py-0.5 rounded-full text-xs font-semibold tabular-nums border"
        style={{
          backgroundColor: isFunded ? "var(--funded)" : "var(--surface)",
          color: isFunded ? "#FFFFFF" : "var(--text)",
          borderColor: isFunded ? "var(--funded)" : "var(--line)",
        }}
      >
        {clamped}%
      </span>
    </div>
  );
}
