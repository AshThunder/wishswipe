import {
  Address,
  Asset,
  Contract,
  Keypair,
  Networks,
  Transaction,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";
import proof from "../../evidence/testnet-proof.json";
import {
  type GiftCategory,
  type TxActivity,
  type WishItem,
  normalizeCategory,
  normalizeStatus,
} from "./types";
import { signXdrWithFreighter } from "./wallet";

export const TESTNET_PROOF = proof;

export const CONTRACT_ID =
  (import.meta.env?.VITE_WISHSWIPE_CONTRACT_ID as string | undefined) || proof.contractId;

export const RPC_URL =
  (import.meta.env?.VITE_STELLAR_RPC_URL as string | undefined) || proof.rpcUrl;

export const NATIVE_XLM_SAC = Asset.native().contractId(Networks.TESTNET);

export function explorerTxUrl(hash: string): string {
  return `https://stellar.expert/explorer/testnet/tx/${hash}`;
}

export function explorerContractUrl(id = CONTRACT_ID): string {
  return `https://stellar.expert/explorer/testnet/contract/${id}`;
}

export function explorerAccountUrl(address: string): string {
  return `https://stellar.expert/explorer/testnet/account/${address}`;
}

export function mapContractError(rawMessage: string): string {
  const m = /Error\(Contract, #(\d+)\)/.exec(rawMessage);
  if (m) {
    switch (Number(m[1])) {
      case 1:
        return "Target price must be greater than zero.";
      case 2:
        return "Gift title must be between 1 and 80 characters.";
      case 3:
        return "Deadline must be in the future.";
      case 4:
        return "That wishlist item could not be found on-chain.";
      case 5:
        return "This gift is no longer accepting contributions.";
      case 6:
        return "Chip-in amount must be greater than zero.";
      case 7:
        return "Overpay blocked by contract (#7): amount exceeds the remaining pot.";
      case 8:
        return "This gift’s deadline has passed.";
      case 9:
        return "Only the wishlist owner can claim a funded gift.";
      case 10:
        return "This gift must reach 100% funding before it can be claimed.";
      case 11:
        return "Refunds unlock only after the deadline passes.";
      case 12:
        return "There are no contributions to refund on this item.";
      default:
        return `Contract rejected call with code #${m[1]}.`;
    }
  }
  if (/insufficient|balance is not sufficient|underfunded/i.test(rawMessage)) {
    return "Account balance is too low on Stellar Testnet. Fund it via Friendbot and retry.";
  }
  if (/preflight queue full|-32004/i.test(rawMessage)) {
    return "Stellar Testnet RPC is briefly busy. Please try again in a moment.";
  }
  return rawMessage;
}

export function getSnapshotItems(): WishItem[] {
  return proof.itemsSnapshot.map((it) => ({
    id: Number(it.id),
    owner: it.owner,
    token: it.token,
    title: it.title,
    category: normalizeCategory(it.category),
    priceStroops: BigInt(it.priceStroops),
    fundedStroops: BigInt(it.fundedStroops),
    deadline: Number(it.deadline),
    status: normalizeStatus(it.status),
    contributors: [...it.contributors],
  }));
}

export function getSeededActivities(): TxActivity[] {
  const t = proof.transactions;
  return [
    {
      id: "seed-refund-5",
      label: "Refunded expired gift #5 (Vinyl Turntable)",
      hash: t.refundItem5,
      itemId: 5,
      amountXlm: 10,
      actor: "Ada",
      createdAt: proof.seededAt,
    },
    {
      id: "seed-claim-4",
      label: "Claimed funded gift #4 (35mm Camera)",
      hash: t.claimItem4Maya,
      itemId: 4,
      amountXlm: 30,
      actor: "Maya",
      createdAt: proof.seededAt,
    },
    {
      id: "seed-contrib-4b",
      label: "Final chip-in on #4 (35mm Camera) hit 100%",
      hash: t.contributeItem4Tunde,
      itemId: 4,
      amountXlm: 15,
      actor: "Tunde",
      createdAt: proof.seededAt,
    },
    {
      id: "seed-contrib-1",
      label: "Chipped in on #1 (Headphones)",
      hash: t.contributeItem1Ada,
      itemId: 1,
      amountXlm: 30,
      actor: "Ada",
      createdAt: proof.seededAt,
    },
    {
      id: "seed-deploy",
      label: "Deployed wishswipe-escrow contract",
      hash: t.contractDeploy,
      createdAt: proof.seededAt,
    },
  ];
}

export async function ensureFriendbotFunded(publicKey: string): Promise<void> {
  const res = await fetch(
    `https://friendbot.stellar.org?addr=${encodeURIComponent(publicKey)}`
  );
  if (!res.ok) {
    const body = await res.text();
    if (!body.includes("createAccountAlreadyExist")) {
      throw new Error(`Friendbot could not fund ${publicKey.slice(0, 8)}… (${res.status})`);
    }
  }
}

export async function fetchItemsOnChain(): Promise<{ items: WishItem[]; source: "live" | "snapshot" }> {
  try {
    const server = new rpc.Server(RPC_URL);
    const contract = new Contract(CONTRACT_ID);
    const acct = await server.getAccount(proof.accounts.maya);
    const tx = new TransactionBuilder(acct, {
      fee: "100",
      networkPassphrase: Networks.TESTNET,
    })
      .addOperation(contract.call("list_items"))
      .setTimeout(20)
      .build();

    const sim = await server.simulateTransaction(tx);
    if (!rpc.Api.isSimulationSuccess(sim) || !sim.result) {
      return { items: getSnapshotItems(), source: "snapshot" };
    }
    const raw = scValToNative(sim.result.retval) as Array<Record<string, unknown>>;
    const items: WishItem[] = raw.map((it) => ({
      id: Number(it.id),
      owner: String(it.owner),
      token: String(it.token),
      title: String(it.title),
      category: normalizeCategory(String(it.category)),
      priceStroops: BigInt(it.price as string | number | bigint),
      fundedStroops: BigInt(it.funded as string | number | bigint),
      deadline: Number(it.deadline),
      status: normalizeStatus(it.status),
      contributors: Array.isArray(it.contributors) ? it.contributors.map(String) : [],
    }));
    return { items, source: "live" };
  } catch {
    return { items: getSnapshotItems(), source: "snapshot" };
  }
}

export function buildContributeOp(contributor: string, itemId: number, amountStroops: bigint) {
  const c = new Contract(CONTRACT_ID);
  return c.call(
    "contribute",
    new Address(contributor).toScVal(),
    nativeToScVal(BigInt(itemId), { type: "u64" }),
    nativeToScVal(amountStroops, { type: "i128" })
  );
}

export function buildAddItemOp(args: {
  owner: string;
  title: string;
  category: GiftCategory;
  priceStroops: bigint;
  deadlineSec: number;
}) {
  const c = new Contract(CONTRACT_ID);
  return c.call(
    "add_item",
    new Address(args.owner).toScVal(),
    new Address(NATIVE_XLM_SAC).toScVal(),
    nativeToScVal(args.title.trim(), { type: "string" }),
    nativeToScVal(args.category, { type: "string" }),
    nativeToScVal(args.priceStroops, { type: "i128" }),
    nativeToScVal(BigInt(args.deadlineSec), { type: "u64" })
  );
}

export function buildClaimOp(owner: string, itemId: number) {
  const c = new Contract(CONTRACT_ID);
  return c.call(
    "claim",
    new Address(owner).toScVal(),
    nativeToScVal(BigInt(itemId), { type: "u64" })
  );
}

export function buildRefundAllOp(caller: string, itemId: number) {
  const c = new Contract(CONTRACT_ID);
  return c.call(
    "refund_all",
    new Address(caller).toScVal(),
    nativeToScVal(BigInt(itemId), { type: "u64" })
  );
}

async function waitForTx(server: rpc.Server, hash: string): Promise<string> {
  for (let i = 0; i < 40; i++) {
    const res = await server.getTransaction(hash);
    if (res.status === rpc.Api.GetTransactionStatus.SUCCESS) {
      return hash;
    }
    if (res.status === rpc.Api.GetTransactionStatus.FAILED) {
      throw new Error(`Transaction failed on-chain (${hash.slice(0, 10)}…)`);
    }
    await new Promise((r) => setTimeout(r, 1400));
  }
  throw new Error(`Timed out waiting for transaction ${hash.slice(0, 10)}…`);
}

export async function invokeWithSigner(args: {
  publicKey: string;
  op: ReturnType<Contract["call"]>;
  demoKeypair?: Keypair;
}): Promise<{ txHash: string }> {
  const server = new rpc.Server(RPC_URL);
  const acct = await server.getAccount(args.publicKey);
  const tx = new TransactionBuilder(acct, {
    fee: "100",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(args.op)
    .setTimeout(60)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) {
    throw new Error(mapContractError(sim.error));
  }

  const prepared = await server.prepareTransaction(tx);
  let signedTx: Transaction;

  if (args.demoKeypair) {
    prepared.sign(args.demoKeypair);
    signedTx = prepared;
  } else {
    const signedXdr = await signXdrWithFreighter(prepared.toXDR(), args.publicKey);
    signedTx = TransactionBuilder.fromXDR(signedXdr, Networks.TESTNET) as Transaction;
  }

  const sent = await server.sendTransaction(signedTx);
  if (sent.status === "ERROR") {
    throw new Error("Stellar Testnet rejected the transaction.");
  }
  const confirmedHash = await waitForTx(server, sent.hash);
  return { txHash: confirmedHash };
}

export async function simulateOverpayGuard(args: {
  publicKey: string;
  itemId: number;
  overpayStroops: bigint;
}): Promise<string> {
  const server = new rpc.Server(RPC_URL);
  const acct = await server.getAccount(args.publicKey);
  const tx = new TransactionBuilder(acct, {
    fee: "100",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(buildContributeOp(args.publicKey, args.itemId, args.overpayStroops))
    .setTimeout(30)
    .build();
  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) {
    return mapContractError(sim.error);
  }
  return "Simulation unexpectedly succeeded.";
}
