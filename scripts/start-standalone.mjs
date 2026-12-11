#!/usr/bin/env node
/**
 * Runs the standalone production server locally, the same way the Docker image does:
 *   1. copies .next/static and public/ into .next/standalone (Next keeps them separate)
 *   2. spawns `node .next/standalone/server.js` with the current environment
 *
 * Usage: npm run start:standalone   (after `npm run build`)
 */
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const standalone = path.join(root, ".next", "standalone");

if (!existsSync(path.join(standalone, "server.js"))) {
  console.error("Standalone build not found. Run `npm run build` first.");
  process.exit(1);
}

const staticTarget = path.join(standalone, ".next", "static");
mkdirSync(staticTarget, { recursive: true });
cpSync(path.join(root, ".next", "static"), staticTarget, { recursive: true });
if (existsSync(path.join(root, "public"))) {
  cpSync(path.join(root, "public"), path.join(standalone, "public"), { recursive: true });
}

// The standalone server runs with its own working directory, so relative defaults
// are resolved against the project root here (Docker passes absolute paths anyway).
const env = {
  ...process.env,
  PORT: process.env.PORT ?? "3000",
  HOSTNAME: process.env.HOSTNAME ?? "127.0.0.1",
  DATABASE_PATH: process.env.DATABASE_PATH ?? path.join(root, "data", "mailer.db"),
  LOG_FILE: process.env.LOG_FILE ?? path.join(root, "logs", "mailer.log"),
};
const child = spawn(process.execPath, [path.join(standalone, "server.js")], { stdio: "inherit", cwd: standalone, env });
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("exit", (code) => process.exit(code ?? 0));
