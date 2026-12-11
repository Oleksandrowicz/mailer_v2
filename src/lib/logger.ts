import fs from "node:fs";
import path from "node:path";
import { createStream } from "rotating-file-stream";
import pino, { type Level, type LevelWithSilent } from "pino";
import { getEnv } from "./env";

/**
 * Structured JSON logging (pino).
 *
 *   • stdout            → `docker logs`, journald, any log shipper
 *   • rotating file     → LOG_FILE (10 MB × 7 files, gzip) when configured
 *
 * Events use a stable `event` field (e.g. "message.simulated") so they can be
 * filtered in any log viewer without parsing free text.
 */
let logger: pino.Logger | undefined;

function buildLogger(): pino.Logger {
  const env = getEnv();
  // "silent" is valid for the logger but not for individual streams — a silent stream simply never receives records.
  const level: LevelWithSilent = env.LOG_LEVEL;
  const streamLevel = (level === "silent" ? "fatal" : level) as Level;
  const streams: pino.StreamEntry[] = [{ stream: process.stdout, level: streamLevel }];

  if (env.LOG_FILE) {
    fs.mkdirSync(path.dirname(env.LOG_FILE) || ".", { recursive: true });
    streams.push({
      stream: createStream(path.basename(env.LOG_FILE), {
        size: "10M",
        interval: "1d",
        compress: "gzip",
        maxFiles: 7,
        path: path.dirname(env.LOG_FILE) || ".",
      }),
      level: streamLevel,
    });
  }

  return pino(
    {
      level,
      base: { service: "mailer", version: process.env.npm_package_version ?? undefined },
      timestamp: pino.stdTimeFunctions.isoTime,
      // never let credentials or session cookies reach the log
      redact: {
        paths: [
          "req.headers.authorization",
          "req.headers.cookie",
          "headers.authorization",
          "headers.cookie",
          "password",
          "secret",
        ],
        censor: "[redacted]",
      },
    },
    pino.multistream(streams),
  );
}

export function getLogger(): pino.Logger {
  if (!logger) logger = buildLogger();
  return logger;
}

/** Test helper: drops the cached logger so the next call picks up new env values. */
export function resetLogger(): void {
  logger = undefined;
}
