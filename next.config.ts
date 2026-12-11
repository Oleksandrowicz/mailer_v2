import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker-friendly output: a minimal self-contained server in .next/standalone
  output: "standalone",
  // Plain dynamic SSR: the dashboard always reads fresh data from SQLite
  cacheComponents: false,
  partialPrefetching: false,
  // Hardening: do not advertise the framework
  poweredByHeader: false,
  // Dev server origins allowed to load /_next/* resources — needed when `next dev` runs in
  // GitHub Codespaces or VS Code tunnels, where the page is served from a forwarded domain.
  allowedDevOrigins: ["*.app.github.dev", "*.githubpreview.dev", "*.localhost"],
  // Node-only libraries that must not be bundled by Turbopack
  serverExternalPackages: ["pino", "prom-client", "rotating-file-stream"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
