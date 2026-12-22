import {
  getAddress,
  getNetwork,
  isAllowed,
  requestAccess,
  signTransaction,
} from "@stellar/freighter-api";

export interface FreighterConnection {
  readonly address: string;
  readonly network: string;
}

export async function connectFreighterWallet(): Promise<FreighterConnection> {
  const allowed = await isAllowed();
  if (allowed.error) {
    throw new Error(allowed.error);
  }
  if (!allowed.isAllowed) {
    const access = await requestAccess();
    if (access.error || !access.address) {
      throw new Error(access.error || "Freighter access was declined");
    }
    const net = await getNetwork();
    return { address: access.address, network: net.network || "TESTNET" };
  }
  const addr = await getAddress();
  if (addr.error || !addr.address) {
    throw new Error(addr.error || "Freighter did not return an account address");
  }
  const net = await getNetwork();
  return { address: addr.address, network: net.network || "TESTNET" };
}

export async function signXdrWithFreighter(xdr: string, address: string): Promise<string> {
  const net = await getNetwork();
  if (net.network && net.network !== "TESTNET") {
    throw new Error(
      `Freighter is set to ${net.network}. Switch Freighter to Stellar Testnet to sign.`
    );
  }
  const signed = await signTransaction(xdr, {
    networkPassphrase: "Test SDF Network ; September 2015",
    address,
  });
  if (signed.error || !signed.signedTxXdr) {
    throw new Error(signed.error || "Transaction signing was cancelled in Freighter");
  }
  return signed.signedTxXdr;
}
