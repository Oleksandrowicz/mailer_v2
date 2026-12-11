import { beforeEach } from "vitest";
import { resetEnvCache } from "@/lib/env";
import { closeDb } from "@/lib/db";
import { resetLogger } from "@/lib/logger";

// Every test file starts from a clean, isolated environment:
// no log file, quiet console, temporary SQLite path set per test.
beforeEach(() => {
  closeDb();
  resetEnvCache();
  resetLogger();
  (process.env as Record<string, string | undefined>).NODE_ENV = "test";
  process.env.LOG_FILE = "";
  process.env.LOG_LEVEL = "silent";
  process.env.RATE_LIMIT_PER_MINUTE = "30";
  process.env.MAX_RECIPIENTS = "20";
  delete process.env.BASIC_AUTH_USER;
  delete process.env.BASIC_AUTH_PASSWORD;
  delete process.env.APP_SECRET;
});
