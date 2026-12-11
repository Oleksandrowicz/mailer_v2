import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    setupFiles: ["tests/setup.ts"],
    // node:sqlite and pino are Node-only — never let Vite try to bundle them
    server: { deps: { external: ["node:sqlite", "pino", "prom-client", "rotating-file-stream"] } },
  },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
});
