# WishSwipe

**Swipe right to chip in on a friend’s birthday or graduation gift until each pot is exactly funded on Stellar.**

**Live demo:** https://wishswipe-teal.vercel.app

WishSwipe turns a group wishlist into a playful, Tinder-style swipe deck backed by a real Soroban escrow smart contract on Stellar Testnet. Friends swipe right (or press `→`) to chip in with Testnet XLM, each gift’s progress ring fills smoothly toward 100%, and the final contribution flips the card to **FUNDED** with confetti. The Soroban contract caps contributions at the exact item price so nobody can overpay, lets the wishlist owner claim once funded, and refunds every contributor in full if a deadline passes unfunded.

Built by **Chris Golden** for **Stellar Hacks: Full Orbit** (Default Track).

---

## Screenshots

| Desktop Swipe Deck | Chip-In & Overpay Guard | 100% FUNDED Card Flip |
|---|---|---|
| ![Desktop swipe deck](docs/01-deck-desktop.png) | ![Chip-in sheet](docs/02-chip-in-desktop.png) | ![Funded flip with confetti](docs/03-funded-flip-desktop.png) |

| Mobile Deck (390px) | Mobile All Gifts & Ledger (390px) | Peeking Card Stack (390px) |
|---|---|---|
| ![Mobile swipe deck](docs/04-deck-mobile-390.png) | ![Mobile ledger](docs/05-ledger-mobile-390.png) | ![Peeking stack](docs/06-stack-mobile-390.png) |

---

## Deployed on Stellar Testnet

- **Network:** Stellar Testnet (`Test SDF Network ; September 2015`)
- **Contract ID:** [`CAM2BO3EIVJVMDIZYXFQYLOPQTG5FXHRMDSEZG5J2E7ZRKOHA65BYPKO`](https://stellar.expert/explorer/testnet/contract/CAM2BO3EIVJVMDIZYXFQYLOPQTG5FXHRMDSEZG5J2E7ZRKOHA65BYPKO)
- **Token:** Native XLM Stellar Asset Contract (`CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`)
- **WASM SHA-256:** `93e3f6de9542f592fab7225e65a3940c080b36634cdcfa7925bf2a292fe3e0f0` (15,543 bytes)

### Verifiable Testnet Proof Transactions

| Action | Tx Hash (Stellar Expert) |
|---|---|
| WASM Upload | [`8bcd4b6e…01bdb473`](https://stellar.expert/explorer/testnet/tx/8bcd4b6ec3e043310de19ce0858fbc4724d52f71d1f03b165085a1a201bdb473) |
| Contract Deploy | [`86c2f54a…f209a68d`](https://stellar.expert/explorer/testnet/tx/86c2f54a491086bb43a61ffc06e85604f35cb8e6ee9d26fb4c8d95e3f209a68d) |
| Add Gift #1 (Headphones, 50 XLM) | [`3eee7b42…af7c8ba4`](https://stellar.expert/explorer/testnet/tx/3eee7b428391aeca0b41522edf173fca74b2865e0fa3623d98c0869baf7c8ba4) |
| Ada chips in 30 XLM on #1 | [`fa9d4735…1ca82a29`](https://stellar.expert/explorer/testnet/tx/fa9d4735b6db12268e360325fba79091d44548423860e484cb8729df1ca82a29) |
| Overpay Cap Verified on #1 (+25 XLM vs 20 left) | Rejected by contract: `Error(Contract, #7) ExceedsRemaining` |
| Add Gift #4 (35mm Camera, 30 XLM) | [`63c175fa…34fa57a55`](https://stellar.expert/explorer/testnet/tx/63c175fafa757b34de9abf5057bd1a53e1ed257c1c05a85524e622434fa57a55) |
| Ada (15 XLM) + Tunde (15 XLM) fund #4 to 100% | [`53588e76…a4e3e990`](https://stellar.expert/explorer/testnet/tx/53588e76597e2481d1f5dc00ad5c055991656a79ce61f95b511c80caa4e3e990) / [`07bf207f…b35fbf2`](https://stellar.expert/explorer/testnet/tx/07bf207fe29e88015bb395124dce771b32089dad7e247eee2ae2cd476b35fbf2) |
| Maya claims funded pot #4 (30 XLM) | [`28aa0b9b…eb0c91d`](https://stellar.expert/explorer/testnet/tx/28aa0b9bfc9c96fddacc96610dd36594518895819954b7aa66659c521eb0c91d) |
| Browser demo chip-in of the remaining 60 XLM on #2 (Espresso Machine), card flips to FUNDED | [e121d809…1c466062](https://stellar.expert/explorer/testnet/tx/e121d809c3d0c045d2c0878bffcf13a373f79a287a899d6503bfa8fe1c466062) |
| Expired Gift #5 `refund_all` (10 XLM returned) | [`740ec8f6…d32f90d7`](https://stellar.expert/explorer/testnet/tx/740ec8f6acbc5230336eaca8b6a2f2df87b8f55cf671f2d3b2c23004d32f90d7) |

All proof metadata is stored in [`evidence/testnet-proof.json`](evidence/testnet-proof.json).

---

## Architecture

```
React 19 + TypeScript + Tailwind v4 (Vite)
 ├── SwipeCard.tsx        Pointer-event drag physics, stamps, 3D FUNDED flip
 ├── ProgressRing.tsx     Circular SVG progress ring + original duotone GiftArtwork
 ├── ConfettiBurst.tsx    Canvas geometric confetti (respects prefers-reduced-motion)
 ├── ChipInSheet.tsx      Radix Dialog chip-in + live Soroban overpay guard check
 ├── AddWishSheet.tsx     Create new wishlist items on-chain (add_item)
 ├── ItemDetailSheet.tsx  Inspect contributors, claim funded pot, or trigger refund_all
 └── src/lib/stellar.ts   Soroban RPC client + Freighter API + Friendbot Demo Wallets
        │
        ▼ (Stellar Testnet Soroban RPC)
contracts/wishswipe-escrow (Rust / soroban-sdk 30.0.0)
 ├── add_item(owner, token, title, category, price, deadline) -> u64
 ├── contribute(contributor, item_id, amount) -> WishItem   [enforces amount <= price - funded]
 ├── claim(owner, item_id) -> i128                          [owner only, status == Funded]
 ├── refund_all(caller, item_id) -> i128                    [anyone after deadline if unfunded]
 └── list_items() / get_item() / get_contribution()         [read-only views + contract events]
```

### Dual Signing Modes
1. **Freighter Wallet:** Connects via `@stellar/freighter-api` on Stellar Testnet so any real user can sign `contribute`, `add_item`, `claim`, and `refund_all` directly from their wallet.
2. **Demo Wallets (Solo Demo Mode):** Generates ephemeral Testnet keypairs locally in `localStorage` (no secret keys committed to git) and auto-funds them via Stellar Friendbot. Switch between **Ada (Friend)**, **Tunde (Friend)**, and **Maya (Owner)** to demonstrate two friends funding a gift and the owner claiming it in one browser window using real Stellar Testnet transactions.
3. **Visitor Demo Wallet:** Each browser can generate its own Testnet keypair, stored only in that browser’s `localStorage`, and fund it via Stellar Friendbot so a visitor can chip in from their own address. Shared Ada/Tunde/Maya demo wallets remain available as a fallback.

---

## Run Locally

### Prerequisites
- Node.js 20+ and npm
- (Optional, for rebuilding/testing the Soroban contract) Rust + `wasm32v1-none` target

### Quick Start (< 3 commands)
```bash
npm install
npm run verify:testnet   # Reads live state from the deployed Stellar Testnet contract
npm run dev              # Opens WishSwipe at http://localhost:5177
```

### Run All Tests
```bash
npm test                 # 8 Vitest unit tests (money math, error mapping, Soroban op builders)
npm run test:contract    # 5 Rust Soroban unit tests (overpay cap, claim, refund_all, events)
npm run typecheck        # TypeScript strict check
npm run build            # Production Vite bundle
```

---

## Design

Gift-wrap look: a raspberry primary (#C2185B) on wrapping-paper cream with plum ink outlines and chunky offset shadows. Each gift category has its own tinted card and colour identity (teal audio, coral kitchen, violet desk, blue camera, magenta vinyl, green travel, yellow books, pink tickets); text colours on those tints meet WCAG AA. The deck shows the next two cards peeking out behind the top card, offset, scaled and slightly rotated. Illustrations are original multi-colour SVGs drawn for this project. Dragging tilts the card, tints it and reveals a glowing CHIP IN or SKIP stamp, and releasing springs it back. When the last chip-in lands, the ring fills with a slight overshoot, the card flips in 3D to a wrapped-gift back with a ribbon-stamp FUNDED seal and bow, and gift-wrap confetti (ribbons, scraps, bows) falls. Phones that support it get a short vibration. Motion is removed when the device asks for reduced motion.

## Design & Credits

- **Typography:** Self-hosted via `@fontsource/fredoka` (SIL Open Font License 1.1) for playful card titles and `@fontsource/ibm-plex-sans` (SIL Open Font License 1.1) for crisp UI copy and tabular XLM figures.
- **Icons:** [`lucide-react`](https://lucide.dev/) (ISC License).
- **Accessible Dialog Primitives:** [`radix-ui`](https://www.radix-ui.com/) (MIT License).
- **Gift Illustrations:** Original duotone SVG artwork created for WishSwipe in `src/components/GiftArtwork.tsx`.
- **Blockchain SDKs:** `@stellar/stellar-sdk`, `@stellar/freighter-api`, and `soroban-sdk` (Apache-2.0).

## License

MIT — see [LICENSE](LICENSE).
