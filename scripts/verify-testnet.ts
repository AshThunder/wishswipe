import fs from "node:fs";
import path from "node:path";
import { Contract, Networks, TransactionBuilder, rpc, scValToNative } from "@stellar/stellar-sdk";

async function main() {
  const proofPath = path.resolve("evidence/testnet-proof.json");
  const proof = JSON.parse(fs.readFileSync(proofPath, "utf8"));
  const server = new rpc.Server(proof.rpcUrl);
  const contract = new Contract(proof.contractId);

  const acct = await server.getAccount(proof.accounts.maya);
  const tx = new TransactionBuilder(acct, {
    fee: "100",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(contract.call("list_items"))
    .setTimeout(30)
    .build();
  const sim = await server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(sim) || !sim.result) {
    throw new Error("list_items failed on Testnet");
  }
  const items = scValToNative(sim.result.retval) as Array<Record<string, unknown>>;
  console.log(`Verified contract ${proof.contractId} on Stellar Testnet: ${items.length} items on-chain`);
  for (const it of items) {
    console.log(
      `  #${it.id} "${it.title}" | ${Number(it.funded) / 1e7}/${Number(it.price) / 1e7} XLM | status=${it.status}`
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
