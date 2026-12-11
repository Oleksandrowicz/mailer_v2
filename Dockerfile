# syntax=docker/dockerfile:1.7
# ---------------------------------------------------------------------------
# Mailer — multi-stage build producing a minimal standalone Next.js image
#   deps    → install exact dependencies from the lockfile
#   builder → next build (output: "standalone")
#   runner  → node:24-alpine, non-root, read-only-friendly, health-checked
# ---------------------------------------------------------------------------

FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:24-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:24-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    DATABASE_PATH=/data/mailer.db \
    LOG_FILE=/app/logs/mailer.log \
    LOG_LEVEL=info

# node:sqlite ships with Node 24 — no native addons, nothing to compile
RUN addgroup -S mailer -g 1001 && adduser -S mailer -u 1001 -G mailer

COPY --from=builder --chown=mailer:mailer /app/.next/standalone ./
COPY --from=builder --chown=mailer:mailer /app/.next/static ./.next/static

# Volumes are mounted here (journal + rotated logs); the rest of the FS can stay read-only
RUN mkdir -p /data /app/logs && chown -R mailer:mailer /data /app/logs

USER mailer
EXPOSE 3000
VOLUME ["/data", "/app/logs"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null 2>&1 || exit 1

CMD ["node", "server.js"]
