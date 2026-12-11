import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach } from "vitest";
import { closeDb } from "@/lib/db";
import { resetEnvCache } from "@/lib/env";
import { resetLogger } from "@/lib/logger";

/**
 * Gives every test a throw-away SQLite file and a fresh module cache.
 * Import this helper from a test file and call `isolatedDatabase()` at top level.
 */
export function isolatedDatabase(): { dbPath: string } {
  const state = { dbPath: "" };

  beforeEach(() => {
    closeDb();
    resetEnvCache();
    resetLogger();
    const dir = mkdtempSync(path.join(tmpdir(), "mailer-test-"));
    state.dbPath = path.join(dir, "mailer.db");
    process.env.DATABASE_PATH = state.dbPath;
  });

  afterEach(() => {
    closeDb();
    const dir = path.dirname(state.dbPath);
    if (dir.startsWith(tmpdir())) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  return state;
}
