export type FriendbotOutcome =
  | { ok: true }
  | { ok: false; rateLimited: boolean; reason: string };

export interface FriendbotOptions {
  attempts?: number;
  timeoutMs?: number;
  retryDelayMs?: number;
  fetchImpl?: typeof fetch;
  onAttempt?: (attempt: number, attempts: number) => void;
}

const FRIENDBOT_URL = "https://friendbot.stellar.org";

function isRateLimited(status: number, body: string): boolean {
  return status === 429 || /rate.?limit|too many requests|throttl/i.test(body);
}

/**
 * Funds a testnet account through Friendbot, retrying on slowness or transient
 * failures. Resolves with a result instead of throwing so callers can decide
 * whether to fall back to the shared demo signers.
 */
export async function fundWithFriendbot(
  publicKey: string,
  options: FriendbotOptions = {}
): Promise<FriendbotOutcome> {
  const attempts = options.attempts ?? 3;
  const timeoutMs = options.timeoutMs ?? 15000;
  const retryDelayMs = options.retryDelayMs ?? 1500;
  const doFetch = options.fetchImpl ?? fetch;

  let last: FriendbotOutcome = { ok: false, rateLimited: false, reason: "Friendbot did not respond." };

  for (let attempt = 1; attempt <= attempts; attempt++) {
    options.onAttempt?.(attempt, attempts);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await doFetch(`${FRIENDBOT_URL}?addr=${encodeURIComponent(publicKey)}`, {
        signal: controller.signal,
      });
      const body = await res.text().catch(() => "");
      if (res.ok || body.includes("createAccountAlreadyExist")) {
        return { ok: true };
      }
      if (isRateLimited(res.status, body)) {
        last = {
          ok: false,
          rateLimited: true,
          reason: "Friendbot is rate-limiting new testnet accounts right now.",
        };
        // A rate limit won't clear within a couple of seconds; stop retrying.
        return last;
      }
      last = {
        ok: false,
        rateLimited: false,
        reason: `Friendbot could not fund this wallet (HTTP ${res.status}).`,
      };
    } catch (err) {
      const aborted = err instanceof Error && err.name === "AbortError";
      last = {
        ok: false,
        rateLimited: false,
        reason: aborted
          ? "Friendbot took too long to respond."
          : "Could not reach Friendbot. Check your connection.",
      };
    } finally {
      clearTimeout(timer);
    }
    if (attempt < attempts) {
      await new Promise((r) => setTimeout(r, retryDelayMs * attempt));
    }
  }
  return last;
}
