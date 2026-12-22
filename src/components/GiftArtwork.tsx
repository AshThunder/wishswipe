import type { CSSProperties } from "react";
import type { GiftCategory } from "../lib/types";

interface GiftArtworkProps {
  category: GiftCategory;
  className?: string;
  style?: CSSProperties;
}

export const CATEGORY_LABELS: Record<GiftCategory, string> = {
  audio: "Headphones & audio",
  kitchen: "Coffee & kitchen",
  desk: "Desk & keyboard",
  camera: "Camera & photo",
  vinyl: "Vinyl & music",
  travel: "Weekend travel",
  books: "Books & e-reader",
  tickets: "Live tickets",
};

export interface CategoryTheme {
  /** Tinted card background */
  readonly card: string;
  /** Saturated colour for ring, progress bar, chips */
  readonly strong: string;
  /** Dark text colour that passes AA on the card tint */
  readonly ink: string;
  /** Illustration body colour */
  readonly body: string;
  readonly bodyDark: string;
  readonly accent: string;
  readonly accent2: string;
}

/**
 * One colour identity per gift category. `ink` on `card` is checked for AA.
 */
export const CATEGORY_THEME: Record<GiftCategory, CategoryTheme> = {
  audio: { card: "#D6F3EE", strong: "#0F766E", ink: "#0B5F59", body: "#2EC4B6", bodyDark: "#1C9488", accent: "#FF6B6B", accent2: "#FFC93C" },
  kitchen: { card: "#FFE3D6", strong: "#D9480F", ink: "#8A2A12", body: "#FF7A45", bodyDark: "#D9551F", accent: "#2EC4B6", accent2: "#FFC93C" },
  desk: { card: "#EBE3FF", strong: "#6D3BD1", ink: "#4A2A86", body: "#8B5CF6", bodyDark: "#6A3FD1", accent: "#FF6B9D", accent2: "#FFC93C" },
  camera: { card: "#DDE9FF", strong: "#1D5FC4", ink: "#0E3F78", body: "#3B82F6", bodyDark: "#2457B8", accent: "#FFC93C", accent2: "#FF6B6B" },
  vinyl: { card: "#FBE0EE", strong: "#B5277A", ink: "#6E1E4A", body: "#E04C9C", bodyDark: "#B12E78", accent: "#2EC4B6", accent2: "#FFC93C" },
  travel: { card: "#E4F3D3", strong: "#4D7C0F", ink: "#274E0B", body: "#84CC16", bodyDark: "#5C9A0C", accent: "#FF7A45", accent2: "#3B82F6" },
  books: { card: "#FFF0C2", strong: "#B45309", ink: "#7A3E00", body: "#F5B700", bodyDark: "#C98E00", accent: "#3B82F6", accent2: "#FF6B6B" },
  tickets: { card: "#FFE1E8", strong: "#C2185B", ink: "#7A1F3D", body: "#F0507F", bodyDark: "#C22F5D", accent: "#2EC4B6", accent2: "#FFC93C" },
};

const INK = "#2B1530";
const SW = 4;

function Ground() {
  return <ellipse cx="100" cy="176" rx="62" ry="9" fill={INK} opacity="0.13" />;
}

function Sparkles({ color }: { color: string }) {
  return (
    <g fill={color}>
      <path d="M28 40l3.2 7.8L39 51l-7.8 3.2L28 62l-3.2-7.8L17 51l7.8-3.2z" />
      <circle cx="172" cy="46" r="5" />
      <circle cx="164" cy="150" r="3.5" />
    </g>
  );
}

/**
 * Original multi-colour SVG gift illustrations drawn for WishSwipe (200x200).
 */
export function GiftArtwork({ category, className = "w-32 h-32", style }: GiftArtworkProps) {
  const t = CATEGORY_THEME[category];
  const common = { className: `gift-art ${className}`, style, "aria-hidden": true as const, viewBox: "0 0 200 200", fill: "none" };

  switch (category) {
    case "audio":
      return (
        <svg {...common}>
          <Sparkles color={t.accent2} />
          <Ground />
          <path d="M40 112V98C40 64 66 38 100 38C134 38 160 64 160 98V112" stroke={INK} strokeWidth="9" strokeLinecap="round" />
          <path d="M52 92C54 70 72 52 92 48" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" opacity="0.7" />
          <rect x="28" y="100" width="36" height="62" rx="17" fill={t.body} stroke={INK} strokeWidth={SW} />
          <rect x="136" y="100" width="36" height="62" rx="17" fill={t.body} stroke={INK} strokeWidth={SW} />
          <rect x="28" y="126" width="36" height="36" rx="16" fill={t.bodyDark} opacity="0.55" />
          <rect x="136" y="126" width="36" height="36" rx="16" fill={t.bodyDark} opacity="0.55" />
          <rect x="57" y="112" width="12" height="38" rx="6" fill={t.accent} stroke={INK} strokeWidth="3.5" />
          <rect x="131" y="112" width="12" height="38" rx="6" fill={t.accent} stroke={INK} strokeWidth="3.5" />
        </svg>
      );
    case "kitchen":
      return (
        <svg {...common}>
          <Sparkles color={t.accent2} />
          <Ground />
          <path d="M78 40c-6-8 6-12 0-22M104 40c-6-8 6-12 0-22" stroke={t.accent} strokeWidth="5" strokeLinecap="round" />
          <rect x="34" y="46" width="118" height="122" rx="20" fill={t.body} stroke={INK} strokeWidth={SW} />
          <rect x="34" y="130" width="118" height="38" rx="18" fill={t.bodyDark} opacity="0.5" />
          <rect x="46" y="58" width="94" height="30" rx="10" fill="#FFFFFF" stroke={INK} strokeWidth="3.5" />
          <circle cx="66" cy="73" r="6" fill={t.accent} stroke={INK} strokeWidth="3" />
          <circle cx="120" cy="73" r="6" fill={t.accent2} stroke={INK} strokeWidth="3" />
          <rect x="84" y="68" width="18" height="10" rx="4" fill={INK} />
          <path d="M84 88v12h18V88" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
          <rect x="48" y="150" width="90" height="10" rx="5" fill={INK} opacity="0.8" />
          <path d="M66 112h50v16c0 12-10 20-22 20h-6c-12 0-22-8-22-20z" fill="#FFFFFF" stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <path d="M116 118h8a8 8 0 0 1 0 16h-8" stroke={INK} strokeWidth={SW} />
        </svg>
      );
    case "desk":
      return (
        <svg {...common}>
          <Sparkles color={t.accent2} />
          <Ground />
          <rect x="18" y="62" width="164" height="86" rx="18" fill={t.body} stroke={INK} strokeWidth={SW} />
          <rect x="18" y="118" width="164" height="30" rx="16" fill={t.bodyDark} opacity="0.5" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect key={`r1${i}`} x={32 + i * 23} y="76" width="17" height="16" rx="4" fill={i === 5 ? t.accent : "#FFFFFF"} stroke={INK} strokeWidth="3" />
          ))}
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={`r2${i}`} x={32 + i * 23 + (i > 0 ? 6 : 0)} y="98" width={i === 0 ? 23 : 17} height="16" rx="4" fill={i === 2 ? t.accent2 : "#FFFFFF"} stroke={INK} strokeWidth="3" />
          ))}
          <rect x="62" y="122" width="76" height="14" rx="5" fill="#FFFFFF" stroke={INK} strokeWidth="3" />
          <circle cx="156" cy="129" r="6" fill={t.accent} stroke={INK} strokeWidth="3" />
        </svg>
      );
    case "camera":
      return (
        <svg {...common}>
          <Sparkles color={t.accent} />
          <Ground />
          <path d="M66 58l10-16h48l10 16" fill={t.bodyDark} stroke={INK} strokeWidth={SW} strokeLinejoin="round" />
          <rect x="24" y="58" width="152" height="106" rx="20" fill={t.body} stroke={INK} strokeWidth={SW} />
          <rect x="24" y="128" width="152" height="36" rx="18" fill={t.bodyDark} opacity="0.5" />
          <rect x="40" y="70" width="30" height="16" rx="5" fill={t.accent2} stroke={INK} strokeWidth="3.5" />
          <circle cx="106" cy="112" r="36" fill="#FFFFFF" stroke={INK} strokeWidth={SW} />
          <circle cx="106" cy="112" r="25" fill={t.bodyDark} stroke={INK} strokeWidth="3.5" />
          <circle cx="106" cy="112" r="13" fill={INK} />
          <circle cx="114" cy="103" r="5" fill="#FFFFFF" />
          <circle cx="156" cy="74" r="5" fill={t.accent} stroke={INK} strokeWidth="3" />
        </svg>
      );
    case "vinyl":
      return (
        <svg {...common}>
          <Sparkles color={t.accent2} />
          <Ground />
          <rect x="26" y="40" width="148" height="128" rx="18" fill={t.body} stroke={INK} strokeWidth={SW} />
          <rect x="26" y="136" width="148" height="32" rx="16" fill={t.bodyDark} opacity="0.5" />
          <circle cx="92" cy="104" r="48" fill={INK} />
          <circle cx="92" cy="104" r="36" stroke="#6B5566" strokeWidth="2.5" />
          <circle cx="92" cy="104" r="27" stroke="#6B5566" strokeWidth="2.5" />
          <path d="M60 76a40 40 0 0 1 18-12" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" opacity="0.6" />
          <circle cx="92" cy="104" r="16" fill={t.accent} stroke="#FFFFFF" strokeWidth="3" />
          <circle cx="92" cy="104" r="4" fill={INK} />
          <circle cx="156" cy="56" r="8" fill={t.accent2} stroke={INK} strokeWidth="3.5" />
          <path d="M156 64l-10 50-14 10" stroke={INK} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "travel":
      return (
        <svg {...common}>
          <Sparkles color={t.accent} />
          <Ground />
          <path d="M76 62V46c0-7 5-12 12-12h24c7 0 12 5 12 12v16" stroke={INK} strokeWidth="8" strokeLinecap="round" />
          <rect x="30" y="60" width="140" height="108" rx="22" fill={t.body} stroke={INK} strokeWidth={SW} />
          <rect x="30" y="136" width="140" height="32" rx="18" fill={t.bodyDark} opacity="0.5" />
          <rect x="60" y="60" width="18" height="108" fill={t.accent} stroke={INK} strokeWidth="3.5" />
          <rect x="122" y="60" width="18" height="108" fill={t.accent} stroke={INK} strokeWidth="3.5" />
          <rect x="88" y="96" width="24" height="20" rx="5" fill="#FFFFFF" stroke={INK} strokeWidth="3.5" />
          <circle cx="150" cy="150" r="18" fill={t.accent2} stroke={INK} strokeWidth="3.5" />
          <path d="M143 150l5 5 9-10" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "books":
      return (
        <svg {...common}>
          <Sparkles color={t.accent2} />
          <Ground />
          <rect x="46" y="28" width="108" height="140" rx="16" fill={t.body} stroke={INK} strokeWidth={SW} />
          <rect x="58" y="42" width="84" height="92" rx="6" fill="#FFFFFF" stroke={INK} strokeWidth="3.5" />
          <path d="M72 64h56M72 82h56M72 100h40" stroke={t.accent} strokeWidth="6" strokeLinecap="round" />
          <circle cx="100" cy="151" r="7" fill="#FFFFFF" stroke={INK} strokeWidth="3.5" />
          <path d="M124 28v34l-9-7-9 7V28" fill={t.accent2} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
        </svg>
      );
    case "tickets":
      return (
        <svg {...common}>
          <Sparkles color={t.accent2} />
          <Ground />
          <g transform="rotate(-8 100 104)">
            <path
              d="M26 66c0-6 5-11 11-11h126c6 0 11 5 11 11v20a16 16 0 0 0 0 32v22c0 6-5 11-11 11H37c-6 0-11-5-11-11v-22a16 16 0 0 0 0-32z"
              fill={t.body}
              stroke={INK}
              strokeWidth={SW}
              strokeLinejoin="round"
            />
            <path d="M132 56v94" stroke={INK} strokeWidth="4" strokeDasharray="7 7" />
            <path d="M50 90h60M50 112h40" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" />
            <path d="M150 92l3.4 7.2 8 .9-5.9 5.4 1.6 7.9-7.1-3.9-7.1 3.9 1.6-7.9-5.9-5.4 8-.9z" fill={t.accent2} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
          </g>
        </svg>
      );
  }
}

/** Gift-wrap bow used on the funded celebration. */
export function BowMark({ className = "w-24 h-16" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 80" className={className} aria-hidden="true" fill="none">
      <path d="M56 34C40 8 12 12 14 32c2 16 28 14 42 6z" fill="#FFC93C" stroke="#2B1530" strokeWidth="4" strokeLinejoin="round" />
      <path d="M64 34C80 8 108 12 106 32c-2 16-28 14-42 6z" fill="#FFC93C" stroke="#2B1530" strokeWidth="4" strokeLinejoin="round" />
      <path d="M54 42L40 74l14-6 6 8 4-30z" fill="#F5B700" stroke="#2B1530" strokeWidth="4" strokeLinejoin="round" />
      <path d="M66 42l14 32-14-6-6 8-4-30z" fill="#F5B700" stroke="#2B1530" strokeWidth="4" strokeLinejoin="round" />
      <circle cx="60" cy="38" r="10" fill="#FF6B6B" stroke="#2B1530" strokeWidth="4" />
    </svg>
  );
}
