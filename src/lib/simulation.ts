import { randomUUID } from "node:crypto";

/**
 * Simulated SMTP provider.
 *
 * No network I/O ever happens here. Instead we reproduce the observable
 * outcomes of a real hand-off — a provider message id, a delivery latency and
 * occasional bounces — so the module can be exercised end-to-end in a demo.
 */
export type DeliveryStatus = "sent" | "failed";

export interface SimulationResult {
  status: DeliveryStatus;
  /** Message-ID the (imaginary) provider assigned; null for bounces. */
  providerId: string | null;
  latencyMs: number;
  /** Bounce reason, e.g. "550 Mailbox unavailable (simulated)". */
  error: string | null;
}

/** Domains that always bounce — documented in the UI so anyone can trigger a failure on purpose. */
export const BOUNCE_DOMAINS: ReadonlySet<string> = new Set(["bounce.example", "example.invalid"]);
/** Local-part prefixes that always bounce (e.g. `fail.john@any-domain`). */
export const BOUNCE_PREFIXES: readonly string[] = ["fail.", "bounce+"];

export const SIMULATION_RULES = [
  "Кожен отримувач перетворюється на окремий запис журналу зі статусом «надіслано» або «bounce».",
  `Адреси з доменом ${[...BOUNCE_DOMAINS].join(" або ")} або з локальною частиною, що починається на fail. / bounce+, імітують відмову 550.`,
  "Затримка доставки та Message-ID генеруються випадково; мережеві запити не виконуються.",
] as const;

const BOUNCE_ERROR = "550 Mailbox unavailable (simulated bounce)";

export function isBounceAddress(recipient: string): boolean {
  const at = recipient.lastIndexOf("@");
  if (at <= 0) return true;
  const local = recipient.slice(0, at);
  const domain = recipient.slice(at + 1);
  return BOUNCE_DOMAINS.has(domain) || BOUNCE_PREFIXES.some((prefix) => local.startsWith(prefix));
}

/** Decides the fate of one recipient. `rng` is injectable for deterministic tests. */
export function simulateDelivery(recipient: string, rng: () => number = Math.random): SimulationResult {
  if (isBounceAddress(recipient)) {
    return {
      status: "failed",
      providerId: null,
      latencyMs: Math.floor(5 + rng() * 35),
      error: BOUNCE_ERROR,
    };
  }
  return {
    status: "sent",
    providerId: `<${randomUUID()}@mailer-sim.local>`,
    latencyMs: Math.floor(35 + rng() * 185),
    error: null,
  };
}
