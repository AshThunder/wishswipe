import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  Address,
  Horizon,
  Keypair,
  Networks,
  Operation,
  Transaction,
  TransactionBuilder,
  hash,
  rpc,
  xdr,
} from "@stellar/stellar-sdk";

export const RPC_URL = process.env.STELLAR_RPC_URL ?? "https://soroban-testnet.stellar.org";
export const HORIZON_URL = process.env.STELLAR_HORIZON_URL ?? "https://horizon-testnet.stellar.org";
export const FRIENDBOT_URL = "https://friendbot.stellar.org";
const WASM_PATH = path.resolve(
  "contracts/wishswipe-escrow/target/wasm32v1-none/release/wishswipe_escrow.wasm"
);

export async function fundAccount(publicKey: string): Promise<void> {
  const res = await fetch(`${FRIENDBOT_URL}?addr=${encodeURIComponent(publicKey)}`);
  if (!res.ok) {
    const body = await res.text();
    if (!body.includes("createAccountAlreadyExist")) {
      throw new Error(`Friendbot failed (${res.status}): ${body}`);
    }
  }
}

async function topUpForHighFee(
  horizon: Horizon.Server,
  target: Keypair,
  neededStroops: bigint
): Promise<void> {
  const acct = await horizon.loadAccount(target.publicKey());
  const xlm = acct.balances.find((b) => b.asset_type === "native");
  let currentStroops = BigInt(Math.floor(Number(xlm?.balance ?? "0") * 1e7));
  const goal = neededStroops + 1_000_000_000n;
  while (currentStroops < goal) {
    const helper = Keypair.random();
    await fundAccount(helper.publicKey());
    const helperAcct = await horizon.loadAccount(helper.publicKey());
    const mergeTx = new TransactionBuilder(helperAcct, {
      fee: "1000",
      networkPassphrase: Networks.TESTNET,
    })
      .addOperation(Operation.accountMerge({ destination: target.publicKey() }))
      .setTimeout(60)
      .build();
    mergeTx.sign(helper);
    await horizon.submitTransaction(mergeTx);
    const updated = await horizon.loadAccount(target.publicKey());
    const updatedXlm = updated.balances.find((b) => b.asset_type === "native");
    currentStroops = BigInt(Math.floor(Number(updatedXlm?.balance ?? "0") * 1e7));
    process.stdout.write(`Topped up via Friendbot merge -> ${Number(currentStroops) / 1e7} XLM\n`);
  }
}

export async function sendAndConfirm(
  server: rpc.Server,
  horizon: Horizon.Server,
  tx: ReturnType<TransactionBuilder["build"]>,
  signer: Keypair
): Promise<rpc.Api.GetSuccessfulTransactionResponse> {
  let sim!: Awaited<ReturnType<rpc.Server["simulateTransaction"]>>;
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      sim = await server.simulateTransaction(tx);
      break;
    } catch (e) {
      const msg = String(e);
      if (msg.includes("preflight queue full") || msg.includes("-32004") || msg.includes("429")) {
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
        continue;
      }
      throw e;
    }
  }
  if (rpc.Api.isSimulationError(sim)) {
    throw new Error(`Simulation failed: ${sim.error}`);
  }
  const minResourceFee = BigInt(sim.minResourceFee ?? "0");
  const u32Max = 4294967295n;

  let txToSend: Transaction | ReturnType<typeof TransactionBuilder.buildFeeBumpTransaction>;

  if (minResourceFee + 100000n > u32Max) {
    await topUpForHighFee(horizon, signer, minResourceFee * 2n);
    const env = tx.toEnvelope();
    if ("v1" in env) {
      (env.v1.tx as { ext: xdr.TransactionExt }).ext = xdr.TransactionExt.sorobanData(
        sim.transactionData.build()
      );
    }
    const inner = new Transaction(env, Networks.TESTNET);
    inner.sign(signer);
    const bumpFeePerOp = (minResourceFee / 2n + 500000n).toString();
    const bump = TransactionBuilder.buildFeeBumpTransaction(
      signer,
      bumpFeePerOp,
      inner,
      Networks.TESTNET
    );
    bump.sign(signer);
    txToSend = bump;
  } else {
    const prepared = await server.prepareTransaction(tx);
    prepared.sign(signer);
    txToSend = prepared;
  }

  const sent = await server.sendTransaction(txToSend);
  if (sent.status === "ERROR") {
    throw new Error(`Transaction rejected: ${JSON.stringify(sent.errorResult)}`);
  }
  for (let i = 0; i < 45; i++) {
    const result = await server.getTransaction(sent.hash);
    if (result.status === rpc.Api.GetTransactionStatus.SUCCESS) {
      return result;
    }
    if (result.status === rpc.Api.GetTransactionStatus.FAILED) {
      throw new Error(`Transaction failed: ${sent.hash}`);
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error(`Transaction timed out: ${sent.hash}`);
}

export async function deployContract(): Promise<{
  contractId: string;
  deployerPublicKey: string;
  wasmUploadTx: string;
  contractDeployTx: string;
  wasmSha256: string;
  wasmBytes: number;
}> {
  if (!fs.existsSync(WASM_PATH)) {
    throw new Error(`WASM not found at ${WASM_PATH}. Run npm run build:contract first.`);
  }

  const server = new rpc.Server(RPC_URL);
  const horizon = new Horizon.Server(HORIZON_URL);
  const deployer = process.env.DEPLOYER_SECRET
    ? Keypair.fromSecret(process.env.DEPLOYER_SECRET)
    : Keypair.random();

  process.stdout.write(`Deployer: ${deployer.publicKey()}\n`);
  await fundAccount(deployer.publicKey());

  const wasmBytes = fs.readFileSync(WASM_PATH);
  const wasmHash = Buffer.from(hash(wasmBytes));
  process.stdout.write(
    `Uploading WASM (${wasmBytes.length} bytes, sha256=${wasmHash.toString("hex")})...\n`
  );

  const acct1 = await server.getAccount(deployer.publicKey());
  const uploadTx = new TransactionBuilder(acct1, {
    fee: "100",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(Operation.uploadContractWasm({ wasm: wasmBytes }))
    .setTimeout(60)
    .build();
  const uploadRes = await sendAndConfirm(server, horizon, uploadTx, deployer);
  process.stdout.write(`WASM upload tx: ${uploadRes.txHash}\n`);

  const salt = crypto.randomBytes(32);
  const preimage = xdr.HashIdPreimage.envelopeTypeContractId(
    new xdr.HashIdPreimageContractId({
      networkId: hash(Buffer.from(Networks.TESTNET)),
      contractIdPreimage: xdr.ContractIdPreimage.contractIdPreimageFromAddress(
        new xdr.ContractIdPreimageFromAddress({
          address: Address.fromString(deployer.publicKey()).toScAddress(),
          salt,
        })
      ),
    })
  );
  const contractId = Address.contract(Buffer.from(hash(preimage.toXDR()))).toString();

  const acct2 = await server.getAccount(deployer.publicKey());
  const createTx = new TransactionBuilder(acct2, {
    fee: "100",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(
      Operation.createCustomContract({
        address: Address.fromString(deployer.publicKey()),
        wasmHash,
        salt,
      })
    )
    .setTimeout(60)
    .build();
  const createRes = await sendAndConfirm(server, horizon, createTx, deployer);
  process.stdout.write(`Contract deploy tx: ${createRes.txHash}\n`);
  process.stdout.write(`Contract ID: ${contractId}\n`);

  return {
    contractId,
    deployerPublicKey: deployer.publicKey(),
    wasmUploadTx: uploadRes.txHash,
    contractDeployTx: createRes.txHash,
    wasmSha256: wasmHash.toString("hex"),
    wasmBytes: wasmBytes.length,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  deployContract().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
