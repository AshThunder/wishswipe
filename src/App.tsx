import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Gift,
  Heart,
  Plus,
  RefreshCw,
  RotateCcw,
  Undo2,
  Wallet,
  X,
} from "lucide-react";
import {
  type DemoPersona,
  type GiftCategory,
  type PersonaId,
  type TxActivity,
  type WalletMode,
  type WishItem,
  formatXlm,
  shortAddress,
  stroopsToXlm,
} from "./lib/types";
import {
  CONTRACT_ID,
  buildAddItemOp,
  buildClaimOp,
  buildContributeOp,
  buildRefundAllOp,
  ensureFriendbotFunded,
  explorerContractUrl,
  explorerTxUrl,
  fetchItemsOnChain,
  getSeededActivities,
  getSnapshotItems,
  invokeWithSigner,
} from "./lib/stellar";
import {
  getDemoKeypair,
  getDemoPersonas,
  markDemoPersonaFunded,
} from "./lib/demo-wallets";
import { connectFreighterWallet } from "./lib/wallet";
import { SwipeCard } from "./components/SwipeCard";
import { ConfettiBurst } from "./components/ConfettiBurst";
import { ChipInSheet } from "./components/ChipInSheet";
import { AddWishSheet } from "./components/AddWishSheet";
import { ItemDetailSheet } from "./components/ItemDetailSheet";
import { WishlistLedger } from "./components/WishlistLedger";

export function App() {
  const [items, setItems] = useState<WishItem[]>(() => getSnapshotItems());
  const [dataSource, setDataSource] = useState<"loading" | "live" | "snapshot">("loading");
  const [deckOrder, setDeckOrder] = useState<number[]>(() =>
    getSnapshotItems()
      .filter((i) => i.status === "Active" || i.status === "Funded")
      .sort((a, b) => (a.status === b.status ? a.id - b.id : a.status === "Active" ? -1 : 1))
      .map((i) => i.id)
  );
  const [skippedIds, setSkippedIds] = useState<number[]>([]);
  const [flippedItemId, setFlippedItemId] = useState<number | null>(null);
  const [confettiKey, setConfettiKey] = useState(0);
  const [lastFundedTx, setLastFundedTx] = useState<Record<number, string>>({});

  // Wallet & Demo Mode state
  const [walletMode, setWalletMode] = useState<WalletMode>("demo");
  const [personas, setPersonas] = useState<DemoPersona[]>(() => getDemoPersonas());
  const [activePersona, setActivePersona] = useState<PersonaId>("tunde");
  const [freighterAddress, setFreighterAddress] = useState<string | null>(null);
  const [walletNotice, setWalletNotice] = useState<string | null>(null);

  // Dialogs & feedback
  const [chipInItem, setChipInItem] = useState<WishItem | null>(null);
  const [addWishOpen, setAddWishOpen] = useState(false);
  const [detailItemId, setDetailItemId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyDetailAction, setBusyDetailAction] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; txHash?: string } | null>(null);
  const [activities, setActivities] = useState<TxActivity[]>(() => getSeededActivities());
  const [mobileTab, setMobileTab] = useState<"deck" | "ledger">("deck");

  const currentPersonaObj = useMemo(
    () => personas.find((p) => p.id === activePersona) ?? personas[0],
    [personas, activePersona]
  );

  const activeAddress =
    walletMode === "freighter" && freighterAddress
      ? freighterAddress
      : currentPersonaObj.publicKey;

  const activeSignerLabel =
    walletMode === "freighter" && freighterAddress
      ? `Freighter (${shortAddress(freighterAddress)})`
      : `${currentPersonaObj.name} (${currentPersonaObj.role})`;

  const syncFromChain = useCallback(async () => {
    setDataSource("loading");
    const res = await fetchItemsOnChain();
    setItems(res.items);
    setDataSource(res.source);
    setDeckOrder((prev) => {
      const eligible = res.items
        .filter((i) => i.status === "Active" || i.status === "Funded")
        .sort((a, b) => (a.status === b.status ? a.id - b.id : a.status === "Active" ? -1 : 1))
        .map((i) => i.id);
      if (prev.length === 0) return eligible;
      const preserved = prev.filter((id) => eligible.includes(id));
      const newlyAdded = eligible.filter((id) => !preserved.includes(id));
      return [...newlyAdded, ...preserved].sort((aId, bId) => {
        const a = res.items.find((x) => x.id === aId);
        const b = res.items.find((x) => x.id === bId);
        if (!a || !b || a.status === b.status) return 0;
        return a.status === "Active" ? -1 : 1;
      });
    });
  }, []);

  useEffect(() => {
    void syncFromChain();
  }, [syncFromChain]);

  const deckItems = useMemo(() => {
    const byId = new Map(items.map((i) => [i.id, i]));
    return deckOrder.map((id) => byId.get(id)).filter((i): i is WishItem => Boolean(i));
  }, [items, deckOrder]);

  const topItem = deckItems[0] ?? null;
  const detailItem = useMemo(
    () => (detailItemId ? items.find((i) => i.id === detailItemId) ?? null : null),
    [items, detailItemId]
  );

  const ensureSignerReady = async (): Promise<{
    publicKey: string;
    demoKeypair?: ReturnType<typeof getDemoKeypair>;
  }> => {
    if (walletMode === "freighter") {
      if (!freighterAddress) {
        const conn = await connectFreighterWallet();
        setFreighterAddress(conn.address);
        return { publicKey: conn.address };
      }
      return { publicKey: freighterAddress };
    }
    const kp = getDemoKeypair(activePersona);
    if (!currentPersonaObj.fundedOnTestnet) {
      await ensureFriendbotFunded(kp.publicKey());
      markDemoPersonaFunded(activePersona);
      setPersonas(getDemoPersonas());
    }
    return { publicKey: kp.publicKey(), demoKeypair: kp };
  };

  const handleConnectFreighter = async () => {
    setWalletNotice(null);
    try {
      const conn = await connectFreighterWallet();
      setFreighterAddress(conn.address);
      setWalletMode("freighter");
      setToast({ message: `Connected Freighter (${shortAddress(conn.address)})` });
    } catch (err) {
      setWalletNotice(
        err instanceof Error
          ? err.message
          : "Freighter extension not found. Use Demo Mode to sign real Testnet transactions."
      );
    }
  };

  const handleSkipTop = useCallback(() => {
    if (!topItem || flippedItemId === topItem.id) return;
    setDeckOrder((prev) => prev.slice(1));
    setSkippedIds((prev) => [topItem.id, ...prev]);
  }, [topItem, flippedItemId]);

  const handleUndoSkip = useCallback(() => {
    setSkippedIds((prev) => {
      if (prev.length === 0) return prev;
      const [last, ...rest] = prev;
      setDeckOrder((order) => [last, ...order.filter((id) => id !== last)]);
      return rest;
    });
  }, []);

  const handleOpenChipInForTop = useCallback(() => {
    if (!topItem) return;
    if (topItem.status === "Funded") {
      setFlippedItemId(topItem.id);
      return;
    }
    setModalError(null);
    setChipInItem(topItem);
  }, [topItem]);

  // Keyboard shortcuts for desktop & accessibility
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (chipInItem || addWishOpen || detailItemId) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        handleSkipTop();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleOpenChipInForTop();
      } else if ((e.key === "z" || e.key === "Z") && skippedIds.length > 0) {
        e.preventDefault();
        handleUndoSkip();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [chipInItem, addWishOpen, detailItemId, handleSkipTop, handleOpenChipInForTop, handleUndoSkip, skippedIds.length]);

  const handleContribute = async (amountStroops: bigint) => {
    if (!chipInItem) return;
    setSubmitting(true);
    setModalError(null);
    try {
      const signer = await ensureSignerReady();
      const op = buildContributeOp(signer.publicKey, chipInItem.id, amountStroops);
      const { txHash } = await invokeWithSigner({
        publicKey: signer.publicKey,
        op,
        demoKeypair: signer.demoKeypair,
      });

      const newFunded = chipInItem.fundedStroops + amountStroops;
      const hitGoal = newFunded >= chipInItem.priceStroops;

      setItems((prev) =>
        prev.map((it) =>
          it.id === chipInItem.id
            ? {
                ...it,
                fundedStroops: newFunded,
                status: hitGoal ? "Funded" : it.status,
                contributors: it.contributors.includes(signer.publicKey)
                  ? it.contributors
                  : [...it.contributors, signer.publicKey],
              }
            : it
        )
      );

      const xlmNum = Number(stroopsToXlm(amountStroops).toFixed(2));
      setActivities((prev) => [
        {
          id: `tx-${txHash}`,
          label: hitGoal
            ? `Final chip-in on #${chipInItem.id} (${chipInItem.title}) hit 100%`
            : `Chipped in on #${chipInItem.id} (${chipInItem.title})`,
          hash: txHash,
          itemId: chipInItem.id,
          amountXlm: xlmNum,
          actor: walletMode === "freighter" ? "Freighter" : currentPersonaObj.name,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);

      const completedId = chipInItem.id;
      setChipInItem(null);

      if (hitGoal) {
        setLastFundedTx((prev) => ({ ...prev, [completedId]: txHash }));
        setFlippedItemId(completedId);
        setConfettiKey((k) => k + 1);
        setToast({
          message: `${chipInItem.title} hit 100% funded!`,
          txHash,
        });
      } else {
        setToast({
          message: `Chipped in ${formatXlm(amountStroops)} on ${chipInItem.title}`,
          txHash,
        });
      }
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Transaction failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateWish = async (input: {
    title: string;
    category: GiftCategory;
    priceStroops: bigint;
    deadlineSec: number;
  }) => {
    setSubmitting(true);
    setModalError(null);
    try {
      const signer = await ensureSignerReady();
      const op = buildAddItemOp({
        owner: signer.publicKey,
        title: input.title,
        category: input.category,
        priceStroops: input.priceStroops,
        deadlineSec: input.deadlineSec,
      });
      const { txHash } = await invokeWithSigner({
        publicKey: signer.publicKey,
        op,
        demoKeypair: signer.demoKeypair,
      });

      setAddWishOpen(false);
      setActivities((prev) => [
        {
          id: `tx-${txHash}`,
          label: `Added wish "${input.title}" (${formatXlm(input.priceStroops)})`,
          hash: txHash,
          amountXlm: stroopsToXlm(input.priceStroops),
          actor: walletMode === "freighter" ? "Freighter" : currentPersonaObj.name,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setToast({ message: `Added "${input.title}" to the on-chain deck`, txHash });
      await syncFromChain();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Could not create wishlist item.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaim = async (item: WishItem) => {
    setBusyDetailAction("claim");
    try {
      const signer = await ensureSignerReady();
      const op = buildClaimOp(signer.publicKey, item.id);
      const { txHash } = await invokeWithSigner({
        publicKey: signer.publicKey,
        op,
        demoKeypair: signer.demoKeypair,
      });
      setItems((prev) =>
        prev.map((it) => (it.id === item.id ? { ...it, status: "Claimed" } : it))
      );
      setActivities((prev) => [
        {
          id: `tx-${txHash}`,
          label: `Claimed funded gift #${item.id} (${item.title})`,
          hash: txHash,
          itemId: item.id,
          amountXlm: stroopsToXlm(item.fundedStroops),
          actor: walletMode === "freighter" ? "Freighter" : currentPersonaObj.name,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setToast({ message: `Claimed ${formatXlm(item.fundedStroops)}!`, txHash });
      setDetailItemId(null);
    } catch (err) {
      setToast({ message: err instanceof Error ? err.message : "Claim failed." });
    } finally {
      setBusyDetailAction(null);
    }
  };

  const handleRefund = async (item: WishItem) => {
    setBusyDetailAction("refund");
    try {
      const signer = await ensureSignerReady();
      const op = buildRefundAllOp(signer.publicKey, item.id);
      const { txHash } = await invokeWithSigner({
        publicKey: signer.publicKey,
        op,
        demoKeypair: signer.demoKeypair,
      });
      setItems((prev) =>
        prev.map((it) => (it.id === item.id ? { ...it, status: "Refunded" } : it))
      );
      setActivities((prev) => [
        {
          id: `tx-${txHash}`,
          label: `Refunded expired gift #${item.id} (${item.title})`,
          hash: txHash,
          itemId: item.id,
          amountXlm: stroopsToXlm(item.fundedStroops),
          actor: walletMode === "freighter" ? "Freighter" : currentPersonaObj.name,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setToast({ message: `Refunded all contributors on #${item.id}`, txHash });
      setDetailItemId(null);
    } catch (err) {
      setToast({ message: err instanceof Error ? err.message : "Refund failed." });
    } finally {
      setBusyDetailAction(null);
    }
  };

  const handleResetDeck = () => {
    const activeIds = items
      .filter((i) => i.status === "Active" || i.status === "Funded")
      .map((i) => i.id);
    setDeckOrder(activeIds);
    setSkippedIds([]);
    setFlippedItemId(null);
  };

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
      {/* Header */}
      <header className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <a href="#top" className="inline-flex items-center gap-2.5 text-[var(--text)] no-underline">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-[12px]"
            style={{ backgroundColor: "var(--accent)", color: "#FFFFFF" }}
            aria-hidden="true"
          >
            <Gift className="h-5 w-5" />
          </span>
          <span className="font-display text-2xl font-semibold tracking-tight">WishSwipe</span>
        </a>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-full border p-1"
            style={{ backgroundColor: "var(--surface)", borderColor: "var(--line)" }}
            role="group"
            aria-label="Signing mode"
          >
            <button
              type="button"
              onClick={() => {
                setWalletMode("demo");
                setWalletNotice(null);
              }}
              aria-pressed={walletMode === "demo"}
              className="min-h-[38px] rounded-full px-3.5 text-sm font-medium transition-colors"
              style={{
                backgroundColor: walletMode === "demo" ? "var(--text)" : "transparent",
                color: walletMode === "demo" ? "#FFFFFF" : "var(--text-muted)",
              }}
            >
              Demo wallets
            </button>
            <button
              type="button"
              onClick={handleConnectFreighter}
              aria-pressed={walletMode === "freighter"}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors"
              style={{
                backgroundColor: walletMode === "freighter" ? "var(--text)" : "transparent",
                color: walletMode === "freighter" ? "#FFFFFF" : "var(--text-muted)",
              }}
            >
              <Wallet className="h-4 w-4" aria-hidden="true" />
              {freighterAddress ? shortAddress(freighterAddress) : "Freighter"}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setModalError(null);
              setAddWishOpen(true);
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)]"
            style={{ backgroundColor: "var(--accent)" }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add wish
          </button>
        </div>
      </header>

      {walletNotice && (
        <div className="mx-auto max-w-[1160px] px-4 sm:px-6">
          <div
            role="status"
            className="mb-3 flex items-center justify-between gap-3 rounded-[var(--radius-md)] border px-4 py-2.5 text-sm"
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--line)",
              color: "var(--text)",
            }}
          >
            <span>{walletNotice}</span>
            <button
              type="button"
              onClick={() => setWalletNotice(null)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--surface-subtle)]"
              aria-label="Dismiss notice"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main id="top" className="mx-auto max-w-[1160px] px-4 pb-12 pt-2 sm:px-6">
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
          {/* Left/Primary Column: Headline + Swipe Deck */}
          <section className="flex flex-col items-center">
            <div className="w-full max-w-[440px] text-center lg:text-left">
              <h1 className="font-display text-3xl font-semibold leading-[1.12] text-[var(--text)] sm:text-4xl">
                Swipe right to chip in until each gift is{" "}
                <span className="relative inline-block">
                  <span>exactly funded</span>
                  <svg
                    viewBox="0 0 180 12"
                    fill="none"
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-1.5 left-0 h-3 w-full"
                    preserveAspectRatio="none"
                  >
                    <path
                      d="M3 8.5C44 2.5 132 2 177 8"
                      stroke="#0F766E"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </h1>
              <p className="mt-3 text-base text-[var(--text-muted)]">
                A Soroban escrow holds each pot in Testnet XLM, blocks overpaying past the price,
                and refunds everyone if a deadline passes unfunded.
              </p>
            </div>

            {/* Demo persona bar */}
            {walletMode === "demo" && (
              <div className="mt-4 flex w-full max-w-[440px] flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border px-3 py-2" style={{ backgroundColor: "var(--surface)", borderColor: "var(--line)" }}>
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  Acting as
                </span>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Demo persona">
                  {personas.map((p) => {
                    const selected = p.id === activePersona;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setActivePersona(p.id)}
                        aria-pressed={selected}
                        className="min-h-[36px] rounded-full px-3 text-xs font-semibold transition-colors"
                        style={{
                          backgroundColor: selected ? "var(--accent-soft)" : "var(--surface-subtle)",
                          color: selected ? "#115E59" : "var(--text)",
                        }}
                      >
                        {p.name} ({p.role === "Birthday Owner" ? "Owner" : "Friend"})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Mobile View Switcher (Deck vs Ledger) */}
            <div className="mt-4 flex w-full max-w-[440px] gap-2 lg:hidden" role="tablist" aria-label="View mode">
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === "deck"}
                onClick={() => setMobileTab("deck")}
                className="min-h-[44px] flex-1 rounded-[var(--radius-sm)] border text-sm font-semibold transition-colors"
                style={{
                  backgroundColor: mobileTab === "deck" ? "var(--text)" : "var(--surface)",
                  color: mobileTab === "deck" ? "#FFFFFF" : "var(--text)",
                  borderColor: "var(--line)",
                }}
              >
                Swipe deck ({deckItems.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === "ledger"}
                onClick={() => setMobileTab("ledger")}
                className="min-h-[44px] flex-1 rounded-[var(--radius-sm)] border text-sm font-semibold transition-colors"
                style={{
                  backgroundColor: mobileTab === "ledger" ? "var(--text)" : "var(--surface)",
                  color: mobileTab === "ledger" ? "#FFFFFF" : "var(--text)",
                  borderColor: "var(--line)",
                }}
              >
                All gifts ({items.length})
              </button>
            </div>

            {/* Interactive Swipe Deck */}
            <div
              className={`mt-5 w-full max-w-[400px] ${mobileTab === "ledger" ? "hidden lg:block" : "block"}`}
            >
              <div className="relative h-[456px] w-full">
                <ConfettiBurst triggerKey={confettiKey} />

                {deckItems.length === 0 ? (
                  <div
                    className="flex h-full flex-col items-center justify-center rounded-[var(--radius-lg)] border p-8 text-center"
                    style={{ backgroundColor: "var(--surface)", borderColor: "var(--line)" }}
                  >
                    <div
                      className="flex h-16 w-16 items-center justify-center rounded-full"
                      style={{ backgroundColor: "var(--surface-subtle)", color: "var(--accent)" }}
                    >
                      <Gift className="h-8 w-8" aria-hidden="true" />
                    </div>
                    <h2 className="mt-4 font-display text-2xl font-semibold text-[var(--text)]">
                      You’ve seen every gift
                    </h2>
                    <p className="mt-2 max-w-[26ch] text-sm text-[var(--text-muted)]">
                      Bring skipped cards back to the deck or add a new wish on Stellar Testnet.
                    </p>
                    <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleResetDeck}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors hover:bg-[var(--surface-subtle)]"
                        style={{ borderColor: "var(--line)", color: "var(--text)" }}
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        Reset deck
                      </button>
                      <button
                        type="button"
                        onClick={() => setAddWishOpen(true)}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-hover)]"
                        style={{ backgroundColor: "var(--accent)" }}
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        Add wish
                      </button>
                    </div>
                  </div>
                ) : (
                  deckItems.slice(0, 3).map((item, idx) => (
                    <SwipeCard
                      key={item.id}
                      item={item}
                      isTop={idx === 0}
                      stackIndex={idx}
                      isFlipped={flippedItemId === item.id}
                      lastFundedTxHash={lastFundedTx[item.id]}
                      currentAddress={activeAddress}
                      claiming={busyDetailAction === "claim"}
                      onSwipeLeft={handleSkipTop}
                      onSwipeRight={handleOpenChipInForTop}
                      onOpenDetail={() => setDetailItemId(item.id)}
                      onClaim={() => void handleClaim(item)}
                      onNextAfterFunded={() => {
                        setFlippedItemId(null);
                        setDeckOrder((prev) => prev.filter((id) => id !== item.id));
                      }}
                    />
                  ))
                )}
              </div>

              {/* Tactile Button Fallbacks (mobile & keyboard parity) */}
              <div className="mt-5 flex items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={handleSkipTop}
                  disabled={!topItem || flippedItemId === topItem?.id}
                  className="inline-flex h-14 w-14 items-center justify-center rounded-full border transition-transform active:scale-95 disabled:opacity-40"
                  style={{
                    backgroundColor: "var(--surface)",
                    borderColor: "var(--line)",
                    color: "var(--pass)",
                  }}
                  aria-label="Skip this gift (Left arrow)"
                  title="Skip (Left arrow)"
                >
                  <X className="h-6 w-6" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={handleUndoSkip}
                  disabled={skippedIds.length === 0}
                  className="inline-flex h-12 w-12 items-center justify-center rounded-full border transition-transform active:scale-95 disabled:opacity-40"
                  style={{
                    backgroundColor: "var(--surface)",
                    borderColor: "var(--line)",
                    color: "var(--text-muted)",
                  }}
                  aria-label="Bring back skipped gift (Z)"
                  title="Undo skip (Z)"
                >
                  <Undo2 className="h-5 w-5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={handleOpenChipInForTop}
                  disabled={!topItem}
                  className="inline-flex h-14 min-w-[148px] items-center justify-center gap-2 rounded-full px-6 text-base font-semibold text-white transition-transform hover:bg-[var(--accent-hover)] active:scale-95 disabled:opacity-40"
                  style={{ backgroundColor: "var(--accent)" }}
                  aria-label="Chip in on this gift (Right arrow)"
                >
                  <Heart className="h-5 w-5" aria-hidden="true" />
                  Chip in
                </button>
              </div>

              <div className="mt-3 flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Drag card or press Left / Right arrows</span>
                <button
                  type="button"
                  onClick={() => void syncFromChain()}
                  className="inline-flex items-center gap-1 font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${dataSource === "loading" ? "animate-spin" : ""}`}
                    aria-hidden="true"
                  />
                  {dataSource === "live"
                    ? "Live Testnet"
                    : dataSource === "loading"
                      ? "Syncing…"
                      : "Snapshot"}
                </button>
              </div>
            </div>
          </section>

          {/* Right Rail (Desktop) / Ledger Tab (Mobile) */}
          <div className={mobileTab === "deck" ? "hidden lg:block" : "block"}>
            <WishlistLedger
              items={items}
              activities={activities}
              activeItemId={topItem?.id}
              onSelectItem={(item) => setDetailItemId(item.id)}
            />
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="mx-auto max-w-[1160px] px-4 py-8 text-sm text-[var(--text-muted)] sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>
            WishSwipe runs on Stellar Testnet with{" "}
            <a
              href={explorerContractUrl(CONTRACT_ID)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-0.5 font-medium text-[var(--accent)] hover:underline"
            >
              wishswipe-escrow
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            . Testnet XLM has no monetary value.
          </p>
          <p>Built by Chris Golden for Stellar Hacks: Full Orbit.</p>
        </div>
      </footer>

      {/* Toast confirmation */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-1/2 z-50 flex w-[calc(100%-32px)] max-w-[420px] -translate-x-1/2 items-center justify-between gap-3 rounded-[var(--radius-md)] px-4 py-3 text-sm text-white sm:left-auto sm:right-6 sm:translate-x-0"
          style={{ backgroundColor: "var(--text)", boxShadow: "var(--shadow-card)" }}
        >
          <div className="min-w-0">
            <p className="font-medium">{toast.message}</p>
            {toast.txHash && (
              <a
                href={explorerTxUrl(toast.txHash)}
                target="_blank"
                rel="noreferrer"
                className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#CCFBF1] underline"
              >
                View on Stellar Expert
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/80 hover:text-white"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Modals */}
      <ChipInSheet
        item={chipInItem}
        signerLabel={activeSignerLabel}
        signerAddress={activeAddress}
        submitting={submitting}
        error={modalError}
        onClose={() => setChipInItem(null)}
        onSubmit={handleContribute}
      />

      <AddWishSheet
        open={addWishOpen}
        signerLabel={activeSignerLabel}
        submitting={submitting}
        error={modalError}
        onClose={() => setAddWishOpen(false)}
        onCreate={handleCreateWish}
      />

      <ItemDetailSheet
        item={detailItem}
        currentAddress={activeAddress}
        busyAction={busyDetailAction}
        onClose={() => setDetailItemId(null)}
        onChipIn={(it) => {
          setModalError(null);
          setChipInItem(it);
        }}
        onClaim={handleClaim}
        onRefund={handleRefund}
      />
    </div>
  );
}

export default App;
