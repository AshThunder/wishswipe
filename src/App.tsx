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
import { fundWithFriendbot } from "./lib/friendbot";
import {
  clearVisitorWallet,
  createVisitorWallet,
  getVisitorKeypair,
  loadVisitorWallet,
  markVisitorWalletFunded,
  type VisitorWallet,
} from "./lib/visitor-wallet";
import { DemoWalletPanel, type VisitorWalletStatus } from "./components/DemoWalletPanel";
import { SwipeCard } from "./components/SwipeCard";
import { GiftArtwork } from "./components/GiftArtwork";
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
  const [visitorWallet, setVisitorWallet] = useState<VisitorWallet | null>(() => loadVisitorWallet());
  const [visitorStatus, setVisitorStatus] = useState<VisitorWalletStatus>(() =>
    loadVisitorWallet()?.funded ? "ready" : "idle"
  );
  const [visitorStatusText, setVisitorStatusText] = useState<string | null>(null);
  const [visitorFallbackReason, setVisitorFallbackReason] = useState<string | null>(null);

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

  // The visitor's own demo wallet signs in demo mode once it is funded.
  const visitorActive = Boolean(visitorWallet?.funded);
  const usingPersona = walletMode === "demo" && !visitorActive;

  const activeAddress =
    walletMode === "freighter" && freighterAddress
      ? freighterAddress
      : visitorActive && visitorWallet
        ? visitorWallet.publicKey
        : currentPersonaObj.publicKey;

  const activeSignerLabel =
    walletMode === "freighter" && freighterAddress
      ? `Freighter (${shortAddress(freighterAddress)})`
      : visitorActive && visitorWallet
        ? `Your demo wallet (${shortAddress(visitorWallet.publicKey)})`
        : `${currentPersonaObj.name} (${currentPersonaObj.role})`;

  const demoActor = visitorActive ? "Your demo wallet" : currentPersonaObj.name;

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
    if (visitorWallet) {
      const vkp = getVisitorKeypair();
      if (vkp && vkp.publicKey() === visitorWallet.publicKey) {
        if (visitorWallet.funded) {
          return { publicKey: vkp.publicKey(), demoKeypair: vkp };
        }
        const funded = await fundVisitorWallet(vkp.publicKey());
        if (funded) {
          return { publicKey: vkp.publicKey(), demoKeypair: vkp };
        }
        // Funding failed. Fall through to the shared demo personas.
      }
    }
    const kp = getDemoKeypair(activePersona);
    if (!currentPersonaObj.fundedOnTestnet) {
      await ensureFriendbotFunded(kp.publicKey());
      markDemoPersonaFunded(activePersona);
      setPersonas(getDemoPersonas());
    }
    return { publicKey: kp.publicKey(), demoKeypair: kp };
  };

  /** Funds the visitor wallet; returns true when it is ready to sign. */
  const fundVisitorWallet = async (publicKey: string): Promise<boolean> => {
    setVisitorStatus("funding");
    setVisitorStatusText("Funding your demo wallet with Friendbot…");
    const result = await fundWithFriendbot(publicKey, {
      onAttempt: (attempt, attempts) => {
        if (attempt > 1) {
          setVisitorStatusText(`Friendbot was slow. Retrying (${attempt} of ${attempts})…`);
        }
      },
    });
    if (result.ok) {
      const updated = markVisitorWalletFunded();
      setVisitorWallet(updated ?? { publicKey, funded: true, createdAt: new Date().toISOString() });
      setVisitorStatus("ready");
      setVisitorStatusText(null);
      setVisitorFallbackReason(null);
      return true;
    }
    setVisitorStatus("failed");
    setVisitorStatusText(result.reason);
    setVisitorFallbackReason(
      result.rateLimited
        ? `${result.reason} Until it works, you’re signing with the shared demo personas (Ada, Tunde, Maya) below.`
        : `${result.reason} Until funding works, you’re signing with the shared demo personas (Ada, Tunde, Maya) below.`
    );
    return false;
  };

  const handleGenerateVisitorWallet = async () => {
    setVisitorStatus("creating");
    setVisitorStatusText("Creating your demo wallet…");
    setVisitorFallbackReason(null);
    const created = createVisitorWallet();
    setVisitorWallet(created);
    const ok = await fundVisitorWallet(created.publicKey);
    if (ok) {
      setToast({ message: `Demo wallet ${shortAddress(created.publicKey)} is ready` });
    }
  };

  const handleRetryVisitorFunding = async () => {
    if (!visitorWallet) return;
    await fundVisitorWallet(visitorWallet.publicKey);
  };

  const handleResetVisitorWallet = () => {
    clearVisitorWallet();
    setVisitorWallet(null);
    setVisitorStatus("idle");
    setVisitorStatusText(null);
    setVisitorFallbackReason(null);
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
          actor: walletMode === "freighter" ? "Freighter" : demoActor,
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
          actor: walletMode === "freighter" ? "Freighter" : demoActor,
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
          actor: walletMode === "freighter" ? "Freighter" : demoActor,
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
          actor: walletMode === "freighter" ? "Freighter" : demoActor,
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
    <div className="min-h-dvh text-[var(--text)]">
      {/* Header */}
      <header className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <a href="#top" className="inline-flex items-center gap-2.5 text-[var(--text)] no-underline">
          <span
            className="flex h-11 w-11 -rotate-6 items-center justify-center rounded-[13px] border-2"
            style={{ backgroundColor: "var(--accent)", borderColor: "#2B1530", color: "#FFFFFF", boxShadow: "3px 3px 0 #2B1530" }}
            aria-hidden="true"
          >
            <Gift className="h-5 w-5" />
          </span>
          <span className="font-display text-[28px] font-bold tracking-tight">WishSwipe</span>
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
            className="btn-chunky inline-flex min-h-[44px] items-center gap-1.5 rounded-full border-2 px-4 text-sm font-semibold text-white hover:bg-[var(--accent-hover)]"
            style={{ backgroundColor: "var(--accent)", borderColor: "#2B1530" }}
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
              <h1 className="font-display text-[34px] font-bold leading-[1.08] text-[var(--text)] sm:text-[42px]">
                Swipe right to chip in until every gift is <span className="marker">exactly funded</span>.
              </h1>
              <p className="mt-4 text-base text-[var(--text-muted)]">
                Maya’s birthday list is below. Swipe right on what you’d chip in for; a Soroban escrow
                holds the pot, refuses anything over the price, and refunds everyone if the deadline passes.
              </p>
            </div>

            {/* Per-visitor demo wallet */}
            {walletMode === "demo" && (
              <DemoWalletPanel
                wallet={visitorWallet}
                status={visitorStatus}
                statusText={visitorStatusText}
                fallbackReason={visitorFallbackReason}
                onGenerate={() => void handleGenerateVisitorWallet()}
                onRetryFunding={() => void handleRetryVisitorFunding()}
                onReset={handleResetVisitorWallet}
              />
            )}

            {/* Demo persona bar: shared fallback signers, hidden while the visitor wallet signs */}
            {usingPersona && (
              <div className="mt-4 flex w-full max-w-[440px] flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border-2 px-3 py-2" style={{ backgroundColor: "var(--surface)", borderColor: "#2B1530" }}>
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  {visitorWallet && visitorStatus === "failed" ? "Fallback: acting as" : "Acting as"}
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
                        className="min-h-[40px] rounded-full border-2 px-3 text-xs font-semibold transition-colors"
                        style={{
                          backgroundColor: selected ? "var(--accent)" : "var(--surface)",
                          borderColor: selected ? "#2B1530" : "var(--line)",
                          color: selected ? "#FFFFFF" : "var(--text)",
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
                className="min-h-[44px] flex-1 rounded-[var(--radius-sm)] border-2 text-sm font-semibold transition-colors"
                style={{
                  backgroundColor: mobileTab === "deck" ? "var(--text)" : "var(--surface)",
                  color: mobileTab === "deck" ? "#FFFFFF" : "var(--text)",
                  borderColor: "#2B1530",
                }}
              >
                Swipe deck ({deckItems.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === "ledger"}
                onClick={() => setMobileTab("ledger")}
                className="min-h-[44px] flex-1 rounded-[var(--radius-sm)] border-2 text-sm font-semibold transition-colors"
                style={{
                  backgroundColor: mobileTab === "ledger" ? "var(--text)" : "var(--surface)",
                  color: mobileTab === "ledger" ? "#FFFFFF" : "var(--text)",
                  borderColor: "#2B1530",
                }}
              >
                All gifts ({items.length})
              </button>
            </div>

            {/* Interactive Swipe Deck */}
            <div
              className={`mt-5 w-full max-w-[400px] ${mobileTab === "ledger" ? "hidden lg:block" : "block"}`}
            >
              <div className="relative mr-3 h-[540px] w-[calc(100%-12px)] sm:h-[556px]">
                <ConfettiBurst triggerKey={confettiKey} />

                {deckItems.length === 0 ? (
                  <div
                    className="relative flex h-full flex-col items-center justify-center overflow-hidden rounded-[var(--radius-lg)] border-[3px] p-8 text-center"
                    style={{ backgroundColor: "#FFE0EC", borderColor: "#2B1530", boxShadow: "var(--shadow-card)" }}
                  >
                    <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1/2 w-6 -translate-x-1/2 border-x-2" style={{ backgroundColor: "#FFC93C", borderColor: "#2B1530" }} />
                    <div className="gift-hover relative">
                      <GiftArtwork category="tickets" className="h-36 w-36" />
                    </div>
                    <h2 className="relative mt-2 rounded-[12px] border-2 px-3 py-1 font-display text-2xl font-semibold text-[var(--text)]" style={{ backgroundColor: "#FFFFFF", borderColor: "#2B1530" }}>
                      That’s the whole deck
                    </h2>
                    <p className="relative mt-3 max-w-[28ch] rounded-[10px] px-2 text-sm text-[var(--text)]" style={{ backgroundColor: "#FFE0EC" }}>
                      {skippedIds.length > 0
                        ? "You skipped " + (skippedIds.length === 1 ? "one gift" : skippedIds.length + " gifts") + ". Give them another look, or add something new."
                        : "Every gift here has been seen. Add a wish and it joins the deck on Stellar Testnet."}
                    </p>
                    <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleResetDeck}
                        className="relative inline-flex min-h-[44px] items-center gap-2 rounded-full border-2 px-4 text-sm font-semibold"
                        style={{ borderColor: "#2B1530", color: "var(--text)", backgroundColor: "#FFFFFF" }}
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        Reset deck
                      </button>
                      <button
                        type="button"
                        onClick={() => setAddWishOpen(true)}
                        className="btn-chunky relative inline-flex min-h-[44px] items-center gap-2 rounded-full border-2 px-4 text-sm font-semibold text-white"
                        style={{ backgroundColor: "var(--accent)", borderColor: "#2B1530" }}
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
              <div className="mt-12 flex items-center justify-center gap-5">
                <button
                  type="button"
                  onClick={handleSkipTop}
                  disabled={!topItem || flippedItemId === topItem?.id}
                  className="btn-chunky inline-flex h-16 w-16 items-center justify-center rounded-full border-[3px] disabled:opacity-40"
                  style={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#2B1530",
                    color: "var(--skip)",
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
                  className="btn-chunky inline-flex h-12 w-12 items-center justify-center rounded-full border-2 disabled:opacity-40"
                  style={{
                    backgroundColor: "#FFC93C",
                    borderColor: "#2B1530",
                    color: "#2B1530",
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
                  className="btn-chunky inline-flex h-16 min-w-[160px] items-center justify-center gap-2 rounded-full border-[3px] px-6 font-display text-lg font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-40"
                  style={{ backgroundColor: "var(--accent)", borderColor: "#2B1530" }}
                  aria-label="Chip in on this gift (Right arrow)"
                >
                  <Heart className="h-5 w-5" aria-hidden="true" />
                  Chip in
                </button>
              </div>

              <div className="mt-3 flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Flick left to skip, right to chip in</span>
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
