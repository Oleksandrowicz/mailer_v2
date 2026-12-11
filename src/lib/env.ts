import { z } from "zod";

/**
 * Validated application configuration.
 *
 * All runtime settings come from environment variables (12-factor style) so the
 * same Docker image can be promoted from a laptop to a server without rebuilds.
 */
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_PATH: z.string().min(1).default("data/mailer.db"),
  LOG_FILE: z.string().default("logs/mailer.log"),
  LOG_LEVEL: z.enum(["trace", "debug", "info", "warn", "error", "silent"]).default("info"),
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).max(10_000).default(30),
  MAX_RECIPIENTS: z.coerce.number().int().min(1).max(500).default(20),
  APP_TIMEZONE: z.string().min(1).default("Europe/Kyiv"),
  APP_SECRET: z.string().default(""),
  BASIC_AUTH_USER: z.string().default(""),
  BASIC_AUTH_PASSWORD: z.string().default(""),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

/** Parse and validate process.env once; throws early with a readable message on misconfiguration. */
export function getEnv(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Некоректні змінні середовища — ${details}`);
  }
  cached = parsed.data;
  return cached;
}

/** Test helper: forces the next getEnv() call to re-read process.env. */
export function resetEnvCache(): void {
  cached = undefined;
}

/** Human-readable warning when optional Basic Auth is half-configured. */
export function authConfigProblem(env: Pick<Env, "BASIC_AUTH_USER" | "BASIC_AUTH_PASSWORD" | "APP_SECRET">): string | null {
  const hasUser = env.BASIC_AUTH_USER.length > 0;
  const hasPass = env.BASIC_AUTH_PASSWORD.length > 0;
  if (hasUser !== hasPass) return "BASIC_AUTH_USER і BASIC_AUTH_PASSWORD мають бути задані разом";
  if (hasUser && hasPass && env.APP_SECRET.length < 16) {
    return "APP_SECRET має бути щонайменше 16 символів, коли ввімкнено BASIC_AUTH";
  }
  return null;
}
