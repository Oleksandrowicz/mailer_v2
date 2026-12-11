#!/usr/bin/env node
/**
 * Captures documentation screenshots with a headless Chromium (Edge/Chrome)
 * through the DevTools protocol — no npm dependencies, Node ≥ 22 (global WebSocket).
 *
 *   node scripts/screenshot.mjs [--base http://localhost:3000] [--out docs/screenshots]
 *
 * Produces full-page captures of every route (overview light/dark, compose, journal,
 * overview on a phone) plus message-dialog.png (first journal letter opened).
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import os from "node:os";

const args = process.argv.slice(2);
const read = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};
const base = (read("--base", process.env.BASE_URL) ?? "http://localhost:3000").replace(/\/$/, "");
const out = path.resolve(read("--out", "docs/screenshots"));
const width = Number(read("--width", "1440"));
const port = Number(read("--port", "9333"));

const candidates = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);
const browserPath = candidates.find((candidate) => existsSync(candidate));
if (!browserPath) {
  console.error("No Chrome/Edge binary found. Set CHROME_PATH.");
  process.exit(1);
}
mkdirSync(out, { recursive: true });

const profile = path.join(os.tmpdir(), `mailer-shots-${process.pid}`);
const browser = spawn(browserPath, [
  "--headless=new",
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${profile}`,
  `--window-size=${width},1000`,
  "--hide-scrollbars",
  "--force-device-scale-factor=1",
  "--no-first-run",
  "--disable-extensions",
  "about:blank",
], { stdio: "ignore" });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForDevTools() {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (response.ok) return;
    } catch {
      /* not yet */
    }
    await sleep(200);
  }
  throw new Error("DevTools endpoint did not come up");
}

class Cdp {
  constructor(url) {
    this.url = url;
    this.id = 0;
    this.pending = new Map();
  }
  async connect() {
    this.ws = new WebSocket(this.url);
    await new Promise((resolve, reject) => {
      this.ws.onopen = resolve;
      this.ws.onerror = reject;
    });
    this.ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.id && this.pending.has(message.id)) {
        const { resolve, reject } = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result);
      }
    };
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  close() {
    this.ws.close();
  }
}

async function capture(theme, file, { route = "/", dialog = false, mobile = false } = {}) {
  const viewWidth = mobile ? 390 : width;
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(base + route)}`, { method: "PUT" })).json();
  const cdp = new Cdp(target.webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: theme }, { name: "prefers-reduced-motion", value: "reduce" }] });
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: viewWidth, height: mobile ? 844 : 1000, deviceScaleFactor: mobile ? 2 : 1, mobile });
  // The first navigation may already be in flight; make sure the page is (re)loaded under the emulated media.
  await cdp.send("Page.navigate", { url: base + route });
  await sleep(300);
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const { result } = await cdp.send("Runtime.evaluate", { expression: "document.readyState === 'complete' && !!document.querySelector('main h1')", returnByValue: true });
    if (result.value) break;
    await sleep(250);
  }
  await cdp.send("Runtime.evaluate", { expression: "document.fonts.ready.then(() => true)", awaitPromise: true });
  await sleep(500);

  let clip;
  if (dialog) {
    await cdp.send("Runtime.evaluate", { expression: "document.querySelector('#journal tbody tr button')?.click()" });
    await sleep(600);
    // The modal backdrop only covers the viewport, so capture just that.
    clip = { x: 0, y: 0, width: viewWidth, height: 1000, scale: 1 };
  } else {
    const { cssContentSize } = await cdp.send("Page.getLayoutMetrics");
    clip = { x: 0, y: 0, width: viewWidth, height: Math.ceil(cssContentSize.height), scale: 1 };
  }
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, ...(clip ? { clip } : {}) });
  writeFileSync(path.join(out, file), Buffer.from(data, "base64"));
  cdp.close();
  await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => {});
  console.log(`✓ ${file}`);
}

try {
  await waitForDevTools();
  await capture("light", "dashboard-light.png");
  await capture("dark", "dashboard-dark.png");
  await capture("light", "compose-light.png", { route: "/compose" });
  await capture("light", "journal-light.png", { route: "/journal" });
  await capture("light", "message-dialog.png", { route: "/journal", dialog: true });
  await capture("light", "dashboard-mobile.png", { mobile: true });
} finally {
  browser.kill();
}
