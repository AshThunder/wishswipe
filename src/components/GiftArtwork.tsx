import type { GiftCategory } from "../lib/types";

interface GiftArtworkProps {
  category: GiftCategory;
  className?: string;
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

/**
 * Original duotone SVG gift illustrations in WishSwipe's cool palette.
 */
export function GiftArtwork({ category, className = "w-24 h-24" }: GiftArtworkProps) {
  switch (category) {
    case "audio":
      return (
        <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
          <path
            d="M26 66V58C26 39.222 41.222 24 60 24C78.778 24 94 39.222 94 58V66"
            stroke="#0F172A"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <rect x="20" y="62" width="18" height="32" rx="9" fill="#CCFBF1" stroke="#0F172A" strokeWidth="4" />
          <rect x="82" y="62" width="18" height="32" rx="9" fill="#CCFBF1" stroke="#0F172A" strokeWidth="4" />
          <rect x="33" y="68" width="6" height="20" rx="3" fill="#0F766E" />
          <rect x="81" y="68" width="6" height="20" rx="3" fill="#0F766E" />
          <path d="M46 42C50 37 55 35 60 35" stroke="#0F766E" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
    case "kitchen":
      return (
        <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
          <rect x="24" y="24" width="72" height="72" rx="14" fill="#EDF1F7" stroke="#0F172A" strokeWidth="4" />
          <rect x="32" y="32" width="56" height="18" rx="6" fill="#0F766E" />
          <circle cx="44" cy="41" r="3.5" fill="#FFFFFF" />
          <circle cx="56" cy="41" r="3.5" fill="#CCFBF1" />
          <rect x="68" y="38" width="12" height="6" rx="3" fill="#FFFFFF" />
          <path d="M48 50V59H72V50" stroke="#0F172A" strokeWidth="3.5" />
          <path
            d="M44 68H74V78C74 84 69 88 63 88H55C49 88 44 84 44 78V68Z"
            fill="#DBEAFE"
            stroke="#0F172A"
            strokeWidth="3.5"
          />
          <path d="M74 71H79C82 71 84 73 84 76C84 79 82 81 79 81H74" stroke="#0F172A" strokeWidth="3.5" />
          <path d="M59 60V64" stroke="#0F766E" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case "desk":
      return (
        <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
          <rect x="16" y="40" width="88" height="44" rx="10" fill="#EDF1F7" stroke="#0F172A" strokeWidth="4" />
          <rect x="24" y="48" width="10" height="8" rx="2" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.5" />
          <rect x="38" y="48" width="10" height="8" rx="2" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.5" />
          <rect x="52" y="48" width="10" height="8" rx="2" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.5" />
          <rect x="66" y="48" width="10" height="8" rx="2" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.5" />
          <rect x="80" y="48" width="16" height="8" rx="2" fill="#0F766E" />
          <rect x="24" y="60" width="14" height="8" rx="2" fill="#CCFBF1" stroke="#0F172A" strokeWidth="2.5" />
          <rect x="42" y="60" width="10" height="8" rx="2" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.5" />
          <rect x="56" y="60" width="10" height="8" rx="2" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.5" />
          <rect x="70" y="60" width="26" height="8" rx="2" fill="#DBEAFE" stroke="#0F172A" strokeWidth="2.5" />
          <rect x="36" y="72" width="48" height="6" rx="2" fill="#0F172A" />
        </svg>
      );
    case "camera":
      return (
        <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
          <path d="M40 34L46 26H74L80 34" fill="#EDF1F7" stroke="#0F172A" strokeWidth="4" strokeLinejoin="round" />
          <rect x="20" y="34" width="80" height="56" rx="12" fill="#EDF1F7" stroke="#0F172A" strokeWidth="4" />
          <circle cx="62" cy="62" r="18" fill="#CCFBF1" stroke="#0F172A" strokeWidth="4" />
          <circle cx="62" cy="62" r="9" fill="#0F766E" />
          <circle cx="65" cy="59" r="2.5" fill="#FFFFFF" />
          <rect x="28" y="42" width="12" height="7" rx="3" fill="#1D4ED8" />
        </svg>
      );
    case "vinyl":
      return (
        <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
          <rect x="20" y="24" width="80" height="72" rx="12" fill="#EDF1F7" stroke="#0F172A" strokeWidth="4" />
          <circle cx="54" cy="60" r="24" fill="#0F172A" />
          <circle cx="54" cy="60" r="15" stroke="#475569" strokeWidth="2" />
          <circle cx="54" cy="60" r="8" fill="#0F766E" />
          <circle cx="54" cy="60" r="2.5" fill="#FFFFFF" />
          <circle cx="88" cy="38" r="5" fill="#CCFBF1" stroke="#0F172A" strokeWidth="3" />
          <path d="M88 43L82 70L74 75" stroke="#0F172A" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "travel":
      return (
        <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
          <path d="M44 38V30C44 26.686 46.686 24 50 24H70C73.314 24 76 26.686 76 30V38" stroke="#0F172A" strokeWidth="4" />
          <rect x="22" y="38" width="76" height="54" rx="12" fill="#DBEAFE" stroke="#0F172A" strokeWidth="4" />
          <path d="M42 38V92M78 38V92" stroke="#0F766E" strokeWidth="4" />
          <rect x="52" y="56" width="16" height="12" rx="3" fill="#FFFFFF" stroke="#0F172A" strokeWidth="3" />
        </svg>
      );
    case "books":
      return (
        <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
          <rect x="28" y="22" width="64" height="76" rx="10" fill="#EDF1F7" stroke="#0F172A" strokeWidth="4" />
          <rect x="36" y="32" width="48" height="48" rx="4" fill="#FFFFFF" stroke="#0F172A" strokeWidth="3" />
          <path d="M44 44H76M44 54H72M44 64H64" stroke="#0F766E" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="60" cy="89" r="3" fill="#0F172A" />
        </svg>
      );
    case "tickets":
      return (
        <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
          <path
            d="M20 42C20 38.686 22.686 36 26 36H94C97.314 36 100 38.686 100 42V52C95.582 52 92 55.582 92 60C92 64.418 95.582 68 100 68V78C100 81.314 97.314 84 94 84H26C22.686 84 20 81.314 20 78V68C24.418 68 28 64.418 28 60C28 55.582 24.418 52 20 52V42Z"
            fill="#CCFBF1"
            stroke="#0F172A"
            strokeWidth="4"
          />
          <path d="M72 36V84" stroke="#0F172A" strokeWidth="3" strokeDasharray="5 5" />
          <path d="M36 55H60M36 65H52" stroke="#0F766E" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );
  }
}
