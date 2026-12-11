/**
 * Next.js instrumentation hook.
 *
 * `next build` also compiles this file for the Edge runtime (because the app has a
 * middleware), where Node-only modules do not exist — so the logger is imported
 * dynamically and only in the Node runtime.
 */
/** Node-only logging helpers; `null` in the Edge runtime. */
async function nodeHooks(): Promise<typeof import("@/lib/node-hooks") | null> {
  if (process.env.NEXT_RUNTIME === "edge") return null;
  return import("@/lib/node-hooks");
}

export async function register(): Promise<void> {
  const hooks = await nodeHooks();
  if (hooks) hooks.logStartup();
}

/** Unhandled errors from pages, route handlers and server actions end up here with request context. */
export async function onRequestError(
  error: Error,
  request: { method?: string; url?: string; path?: string },
  context: { routeKind?: string; routePath?: string; revalidateReason?: string },
): Promise<void> {
  const hooks = await nodeHooks();
  if (!hooks) return;
  hooks.getLogger().error(
    {
      event: "request.unhandled_error",
      method: request.method,
      url: request.url,
      routeKind: context.routeKind,
      routePath: context.routePath,
      err: { message: error.message, name: error.name, stack: error.stack },
    },
    "unhandled request error",
  );
}
