import { getLogger } from "./logger";
import { APP_VERSION } from "./version";

export { getLogger };

/** One structured line at boot — proves logging works before any request arrives. */
export function logStartup(): void {
  getLogger().info(
    { event: "app.started", version: APP_VERSION, node: process.versions.node, env: process.env.NODE_ENV },
    "Mailer module started",
  );
}
