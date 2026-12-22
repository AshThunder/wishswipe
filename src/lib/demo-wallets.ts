import { Keypair } from "@stellar/stellar-sdk";
import type { DemoPersona, PersonaId } from "./types";

const STORAGE_KEY = "wishswipe_demo_keypairs_v1";

interface StoredDemoKeys {
  ada: string;
  tunde: string;
  maya: string;
  funded: Record<PersonaId, boolean>;
}

const PERSONA_META: Record<PersonaId, { name: string; role: "Friend" | "Birthday Owner" }> = {
  ada: { name: "Ada", role: "Friend" },
  tunde: { name: "Tunde", role: "Friend" },
  maya: { name: "Maya", role: "Birthday Owner" },
};

function loadOrCreate(): StoredDemoKeys {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredDemoKeys;
      if (parsed.ada && parsed.tunde && parsed.maya) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  const created: StoredDemoKeys = {
    ada: Keypair.random().secret(),
    tunde: Keypair.random().secret(),
    maya: Keypair.random().secret(),
    funded: { ada: false, tunde: false, maya: false },
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(created));
  } catch {
    // ignore storage errors
  }
  return created;
}

function save(keys: StoredDemoKeys): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
  } catch {
    // ignore
  }
}

export function getDemoPersonas(): DemoPersona[] {
  const keys = loadOrCreate();
  return (["ada", "tunde", "maya"] as PersonaId[]).map((id) => ({
    id,
    name: PERSONA_META[id].name,
    role: PERSONA_META[id].role,
    publicKey: Keypair.fromSecret(keys[id]).publicKey(),
    fundedOnTestnet: Boolean(keys.funded?.[id]),
  }));
}

export function getDemoKeypair(id: PersonaId): Keypair {
  const keys = loadOrCreate();
  return Keypair.fromSecret(keys[id]);
}

export function markDemoPersonaFunded(id: PersonaId): void {
  const keys = loadOrCreate();
  keys.funded = { ...keys.funded, [id]: true };
  save(keys);
}
