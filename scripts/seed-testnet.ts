import fs from "node:fs";
import path from "node:path";
import {
  Address,
  Asset,
  Contract,
  Horizon,
  Keypair,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";
import { HORIZON_URL, RPC_URL, deployContract, fundAccount, sendAndConfirm } from "./deploy";

const NATIVE_XLM_SAC = Asset.native().contractId(Networks.TESTNET);

async function invoke(
  server: rpc.Server,
  horizon: Horizon.Server,
  signer: Keypair,
  op: ReturnType<Contract["call"]>
): Promise<string> {
  const acct = await server.getAccount(signer.publicKey());
  const tx = new TransactionBuilder(acct, {
    fee: "100",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(op)
    .setTimeout(60)
    .build();
  const res = await sendAndConfirm(server, horizon, tx, signer);
  return res.txHash;
}

async function main() {
  const deployed = process.env.EXISTING_CONTRACT_ID
    ? {
        contractId: process.env.EXISTING_CONTRACT_ID,
        deployerPublicKey: process.env.EXISTING_DEPLOYER ?? "",
        wasmUploadTx: process.env.EXISTING_WASM_TX ?? "",
        contractDeployTx: process.env.EXISTING_DEPLOY_TX ?? "",
        wasmSha256: "93e3f6de9542f592fab7225e65a3940c080b36634cdcfa7925bf2a292fe3e0f0",
        wasmBytes: 15543,
      }
    : await deployContract();
  const server = new rpc.Server(RPC_URL);
  const horizon = new Horizon.Server(HORIZON_URL);
  const contract = new Contract(deployed.contractId);

  const maya = Keypair.random();
  const ada = Keypair.random();
  const tunde = Keypair.random();

  process.stdout.write("Funding Maya, Ada, Tunde via Friendbot...\n");
  await Promise.all([
    fundAccount(maya.publicKey()),
    fundAccount(ada.publicKey()),
    fundAccount(tunde.publicKey()),
  ]);

  const nowSec = Math.floor(Date.now() / 1000);
  const twoWeeks = BigInt(nowSec + 14 * 86_400);
  const shortDeadline = BigInt(nowSec + 25);

  const txs: Record<string, string> = {
    wasmUpload: deployed.wasmUploadTx,
    contractDeploy: deployed.contractDeployTx,
  };

  // Item 1: Studio Noise-Canceling Headphones (50 XLM, Ada chips in 30 XLM -> 60% funded)
  process.stdout.write("Seeding item #1 (Headphones, 50 XLM)...\n");
  txs.addItem1 = await invoke(
    server,
    horizon,
    maya,
    contract.call(
      "add_item",
      new Address(maya.publicKey()).toScVal(),
      new Address(NATIVE_XLM_SAC).toScVal(),
      nativeToScVal("Studio Noise-Canceling Headphones", { type: "string" }),
      nativeToScVal("audio", { type: "string" }),
      nativeToScVal(50_0000000n, { type: "i128" }),
      nativeToScVal(twoWeeks, { type: "u64" })
    )
  );
  txs.contributeItem1Ada = await invoke(
    server,
    horizon,
    ada,
    contract.call(
      "contribute",
      new Address(ada.publicKey()).toScVal(),
      nativeToScVal(1n, { type: "u64" }),
      nativeToScVal(30_0000000n, { type: "i128" })
    )
  );

  // Verify overpay cap on-chain via simulation (trying 25 XLM when only 20 XLM remains)
  process.stdout.write("Verifying overpay cap rejection on-chain (Error #7)...\n");
  const overpayAcct = await server.getAccount(tunde.publicKey());
  const overpayTx = new TransactionBuilder(overpayAcct, {
    fee: "100",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(
      contract.call(
        "contribute",
        new Address(tunde.publicKey()).toScVal(),
        nativeToScVal(1n, { type: "u64" }),
        nativeToScVal(25_0000000n, { type: "i128" })
      )
    )
    .setTimeout(30)
    .build();
  let overpaySim!: Awaited<ReturnType<rpc.Server["simulateTransaction"]>>;
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      overpaySim = await server.simulateTransaction(overpayTx);
      break;
    } catch (e) {
      if (String(e).includes("preflight") || String(e).includes("-32004")) {
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
        continue;
      }
      throw e;
    }
  }
  if (!rpc.Api.isSimulationError(overpaySim) || !overpaySim.error.includes("Error(Contract, #7)")) {
    throw new Error(`Expected Error(Contract, #7) for overpay, got: ${JSON.stringify(overpaySim)}`);
  }
  process.stdout.write("Overpay cap confirmed: Error(Contract, #7) ExceedsRemaining\n");

  // Item 2: Compact Espresso Machine (80 XLM, Ada chips in 20 XLM -> 25% funded)
  process.stdout.write("Seeding item #2 (Espresso Machine, 80 XLM)...\n");
  txs.addItem2 = await invoke(
    server,
    horizon,
    maya,
    contract.call(
      "add_item",
      new Address(maya.publicKey()).toScVal(),
      new Address(NATIVE_XLM_SAC).toScVal(),
      nativeToScVal("Compact Espresso Machine", { type: "string" }),
      nativeToScVal("kitchen", { type: "string" }),
      nativeToScVal(80_0000000n, { type: "i128" }),
      nativeToScVal(twoWeeks, { type: "u64" })
    )
  );
  txs.contributeItem2Ada = await invoke(
    server,
    horizon,
    ada,
    contract.call(
      "contribute",
      new Address(ada.publicKey()).toScVal(),
      nativeToScVal(2n, { type: "u64" }),
      nativeToScVal(20_0000000n, { type: "i128" })
    )
  );

  // Item 3: Tactile Mechanical Keyboard (40 XLM, fresh 0% funded)
  process.stdout.write("Seeding item #3 (Mechanical Keyboard, 40 XLM)...\n");
  txs.addItem3 = await invoke(
    server,
    horizon,
    maya,
    contract.call(
      "add_item",
      new Address(maya.publicKey()).toScVal(),
      new Address(NATIVE_XLM_SAC).toScVal(),
      nativeToScVal("Tactile Mechanical Keyboard", { type: "string" }),
      nativeToScVal("desk", { type: "string" }),
      nativeToScVal(40_0000000n, { type: "i128" }),
      nativeToScVal(twoWeeks, { type: "u64" })
    )
  );

  // Item 4: 35mm Film Camera (30 XLM) -> Fully funded by Ada + Tunde -> Claimed by Maya
  process.stdout.write("Seeding item #4 (35mm Camera, 30 XLM -> Fund -> Claim)...\n");
  txs.addItem4 = await invoke(
    server,
    horizon,
    maya,
    contract.call(
      "add_item",
      new Address(maya.publicKey()).toScVal(),
      new Address(NATIVE_XLM_SAC).toScVal(),
      nativeToScVal("Point-and-Shoot 35mm Camera", { type: "string" }),
      nativeToScVal("camera", { type: "string" }),
      nativeToScVal(30_0000000n, { type: "i128" }),
      nativeToScVal(twoWeeks, { type: "u64" })
    )
  );
  txs.contributeItem4Ada = await invoke(
    server,
    horizon,
    ada,
    contract.call(
      "contribute",
      new Address(ada.publicKey()).toScVal(),
      nativeToScVal(4n, { type: "u64" }),
      nativeToScVal(15_0000000n, { type: "i128" })
    )
  );
  txs.contributeItem4Tunde = await invoke(
    server,
    horizon,
    tunde,
    contract.call(
      "contribute",
      new Address(tunde.publicKey()).toScVal(),
      nativeToScVal(4n, { type: "u64" }),
      nativeToScVal(15_0000000n, { type: "i128" })
    )
  );
  txs.claimItem4Maya = await invoke(
    server,
    horizon,
    maya,
    contract.call(
      "claim",
      new Address(maya.publicKey()).toScVal(),
      nativeToScVal(4n, { type: "u64" })
    )
  );

  // Item 5: Weekend Vinyl Turntable (60 XLM, short deadline) -> Ada chips in 10 XLM -> Expires -> refund_all
  process.stdout.write("Seeding item #5 (Vinyl Turntable, short deadline -> Refund)...\n");
  const item5Deadline = BigInt(Math.floor(Date.now() / 1000) + 18);
  txs.addItem5 = await invoke(
    server,
    horizon,
    maya,
    contract.call(
      "add_item",
      new Address(maya.publicKey()).toScVal(),
      new Address(NATIVE_XLM_SAC).toScVal(),
      nativeToScVal("Weekend Vinyl Turntable", { type: "string" }),
      nativeToScVal("vinyl", { type: "string" }),
      nativeToScVal(60_0000000n, { type: "i128" }),
      nativeToScVal(item5Deadline, { type: "u64" })
    )
  );
  txs.contributeItem5Ada = await invoke(
    server,
    horizon,
    ada,
    contract.call(
      "contribute",
      new Address(ada.publicKey()).toScVal(),
      nativeToScVal(5n, { type: "u64" }),
      nativeToScVal(10_0000000n, { type: "i128" })
    )
  );

  // Wait until ledger timestamp passes item5Deadline
  const waitMs = Math.max(0, (Number(item5Deadline) - Math.floor(Date.now() / 1000) + 10) * 1000);
  process.stdout.write(`Waiting ${Math.round(waitMs / 1000)}s for item #5 deadline to pass...\n`);
  await new Promise((r) => setTimeout(r, waitMs));

  txs.refundItem5 = await invoke(
    server,
    horizon,
    ada,
    contract.call(
      "refund_all",
      new Address(ada.publicKey()).toScVal(),
      nativeToScVal(5n, { type: "u64" })
    )
  );
  process.stdout.write(`Refund tx: ${txs.refundItem5}\n`);

  // Read back all items from chain
  const readAcct = await server.getAccount(maya.publicKey());
  const readTx = new TransactionBuilder(readAcct, {
    fee: "100",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(contract.call("list_items"))
    .setTimeout(30)
    .build();
  const readSim = await server.simulateTransaction(readTx);
  if (!rpc.Api.isSimulationSuccess(readSim) || !readSim.result) {
    throw new Error("list_items simulation failed");
  }
  const rawItems = scValToNative(readSim.result.retval) as Array<Record<string, unknown>>;
  const itemsSnapshot = rawItems.map((it) => ({
    id: Number(it.id),
    owner: String(it.owner),
    token: String(it.token),
    title: String(it.title),
    category: String(it.category),
    priceStroops: String(it.price),
    fundedStroops: String(it.funded),
    deadline: Number(it.deadline),
    status: String(it.status),
    contributors: (it.contributors as unknown[]).map(String),
  }));

  const proof = {
    network: "Stellar Testnet",
    rpcUrl: RPC_URL,
    horizonUrl: HORIZON_URL,
    nativeXlmSac: NATIVE_XLM_SAC,
    seededAt: new Date().toISOString(),
    contractId: deployed.contractId,
    wasmSha256: deployed.wasmSha256,
    wasmBytes: deployed.wasmBytes,
    accounts: {
      deployer: deployed.deployerPublicKey,
      maya: maya.publicKey(),
      ada: ada.publicKey(),
      tunde: tunde.publicKey(),
    },
    overpayCheck: {
      itemId: 1,
      attemptedStroops: "250000000",
      remainingStroops: "200000000",
      result: "Error(Contract, #7) ExceedsRemaining",
    },
    transactions: txs,
    itemsSnapshot,
  };

  fs.mkdirSync(path.resolve("evidence"), { recursive: true });
  fs.writeFileSync(
    path.resolve("evidence/testnet-proof.json"),
    JSON.stringify(proof, null, 2) + "\n"
  );
  process.stdout.write("Saved evidence/testnet-proof.json\n");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
