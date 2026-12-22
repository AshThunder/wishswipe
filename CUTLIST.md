# WishSwipe — MVP Cutlist

## Must (shipped)
- Soroban escrow contract (`wishswipe-escrow`) with `add_item`, `contribute` (exact overpay cap), `claim`, `refund_all`, events, and Rust unit tests
- Deployed on Stellar Testnet with real seeded items, partial & full funding, claim, and refund proof transactions
- Playful Tinder-style swipe card deck (pointer drag, rotation, fling, snap-back, button fallbacks, keyboard arrows)
- Gift-registry SVG progress ring + 3D "FUNDED" card flip + geometric confetti (respects `prefers-reduced-motion`)
- Freighter wallet signing + seeded Testnet Demo Mode (switch between Friend 1, Friend 2, and Owner for solo demos)
- Item detail modal + Add Wish modal (owner creates a new on-chain wishlist item)
- README with architecture, contract ID, testnet tx hashes, run instructions, and credits

## Should (included if clean)
- Undo last skip button
- Real-time on-chain state refresh from Soroban RPC
- Explorer links (Stellar Expert Testnet) for every transaction

## Won't (cut for 6-day solo scope)
- Mainnet deployment
- Multi-currency fiat on-ramps / Stripe checkout
- User accounts / backend database (all state lives on Soroban Testnet)
