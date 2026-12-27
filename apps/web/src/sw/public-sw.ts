import { Queue } from "workbox-background-sync";
import { postOutboxChange } from "../lib/offline/channel";
import { runOutboxSyncCore } from "../lib/offline/sync-core";

interface SwExtendableEvent extends Event {
  waitUntil(promise: Promise<unknown>): void;
}

interface SwFetchEvent extends SwExtendableEvent {
  request: Request;
  respondWith(response: Promise<Response> | Response): void;
}

interface SwMessageEvent extends SwExtendableEvent {
  data: unknown;
}

interface SwScope {
  location: Location;
  clients: {
    claim(): Promise<void>;
  };
  skipWaiting(): Promise<void>;
  addEventListener(
    type: "install" | "activate",
    listener: (event: SwExtendableEvent) => void,
  ): void;
  addEventListener(type: "message", listener: (event: SwMessageEvent) => void): void;
  addEventListener(type: "fetch", listener: (event: SwFetchEvent) => void): void;
}

const sw = self as unknown as SwScope;

const SHELL_CACHE = "lce-public-shell-v1";
const ASSET_CACHE = "lce-public-assets-v1";
const OUTBOX_QUEUE_NAME = "lce-lead-outbox";
export const OUTBOX_SYNC_TAG = `workbox-background-sync:${OUTBOX_QUEUE_NAME}`;

const OFFLINE_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#0b1428" />
  <title>Public form · Lead Capture Engine</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; background: #0b1428; color: #f4f7ff; font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    main { width: min(100%, 420px); padding: 28px 22px; border-radius: 22px; border: 1px solid rgba(255,255,255,0.12); background: rgba(255,255,255,0.06); text-align: center; }
    p.eyebrow { margin: 0 0 10px; font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; color: #9fb0d0; font-weight: 700; }
    h1 { margin: 0; font-size: 25px; line-height: 1.2; font-weight: 800; }
    p.copy { margin: 14px 0 0; color: #b9c6e2; font-size: 14px; line-height: 1.55; }
    button { margin-top: 22px; min-height: 44px; padding: 0 20px; border: 0; border-radius: 12px; background: #ffffff; color: #0b1428; font: inherit; font-weight: 700; cursor: pointer; }
  </style>
</head>
<body>
  <main>
    <p class="eyebrow">OFFLINE</p>
    <h1>Connect to the internet once to load this form</h1>
    <p class="copy">Once this form has loaded once on this device, it can keep working if the connection drops.</p>
    <button type="button" onclick="location.reload()">Retry</button>
  </main>
</body>
</html>`;

function normalizeUrl(raw: string): string | null {
  try {
    const url = new URL(raw, sw.location.origin);
    if (url.origin !== sw.location.origin) return null;
    return url.origin + url.pathname + url.search;
  } catch {
    return null;
  }
}

function assetKey(raw: string): string | null {
  const normalized = normalizeUrl(raw);
  if (!normalized) return null;
  const url = new URL(normalized);
  if (!isAllowedAssetPath(url.pathname)) return null;
  return url.origin + url.pathname;
}

function isForbiddenPath(pathname: string): boolean {
  return (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/login")
  );
}

function isAllowedAssetPath(pathname: string): boolean {
  return (
    pathname.startsWith("/_next/static/") ||
    (pathname.startsWith("/media/") && !pathname.endsWith(".mp4")) ||
    pathname === "/f/manifest.webmanifest" ||
    pathname === "/f/icon.svg"
  );
}

function isAllowedPagePath(pathname: string): boolean {
  return (
    pathname.startsWith("/f/") &&
    pathname !== "/f/sw.js" &&
    !isForbiddenPath(pathname)
  );
}

function extractStaticUrls(html: string): string[] {
  const matches = html.match(/\/_next\/static\/[^"'\\\s<>]+/g) || [];
  const urls: string[] = [];
  for (const match of matches) {
    const key = assetKey(match);
    if (key && !urls.includes(key)) urls.push(key);
  }
  return urls;
}

async function cacheAssetUrls(urls: string[]): Promise<void> {
  const assets = await caches.open(ASSET_CACHE);
  const unique = Array.from(new Set(urls));
  await Promise.allSettled(
    unique.map(async (raw) => {
      const key = assetKey(raw);
      if (!key) return;
      try {
        const cached = await assets.match(key);
        if (cached) return;
        const response = await fetch(key, { credentials: "same-origin" });
        if (response && response.ok) {
          await assets.put(key, response);
        }
      } catch {
        // Missing assets simply stay uncached until the next online visit.
      }
    }),
  );
}

async function handleCacheUrls(urls: unknown[]): Promise<void> {
  const shell = await caches.open(SHELL_CACHE);
  const assetUrls: string[] = [];
  for (const raw of urls) {
    if (typeof raw !== "string") continue;
    const normalized = normalizeUrl(raw);
    if (!normalized) continue;
    const url = new URL(normalized);
    if (isForbiddenPath(url.pathname) || url.pathname === "/f/sw.js") {
      continue;
    }
    if (isAllowedAssetPath(url.pathname)) {
      const key = assetKey(url.href);
      if (key) assetUrls.push(key);
      continue;
    }
    if (isAllowedPagePath(url.pathname)) {
      try {
        const response = await fetch(normalized, {
          cache: "no-store",
          credentials: "same-origin",
        });
        if (response && response.ok) {
          const htmlCopy = response.clone();
          try {
            await shell.put(normalized, response);
          } catch {
            // Continue priming assets even if the HTML cache write fails.
          }
          const html = await htmlCopy.text();
          assetUrls.push(...extractStaticUrls(html));
        }
      } catch {
        // The page stays uncached until loaded online again.
      }
    }
  }
  await cacheAssetUrls(assetUrls);
}

async function cacheFirstAsset(request: Request): Promise<Response> {
  const assets = await caches.open(ASSET_CACHE);
  const key = assetKey(request.url);
  if (key) {
    const cached = await assets.match(key);
    if (cached) return cached;
  }
  const response = await fetch(request);
  if (response && response.ok && key) {
    try {
      await assets.put(key, response.clone());
    } catch {
      // Ignore cache quota/opaque failures; the network response still works.
    }
  }
  return response;
}

async function networkFirstPage(
  request: Request,
  event: SwFetchEvent,
): Promise<Response> {
  const shell = await caches.open(SHELL_CACHE);
  const key = normalizeUrl(request.url);
  try {
    const response = await fetch(request);
    if (response && response.ok && key) {
      try {
        const htmlCopy = response.clone();
        await shell.put(key, response.clone());
        const html = await htmlCopy.text();
        const assetUrls = extractStaticUrls(html);
        if (assetUrls.length > 0) {
          const task = cacheAssetUrls(assetUrls);
          if (event && typeof event.waitUntil === "function") {
            event.waitUntil(task);
          } else {
            await task;
          }
        }
      } catch {
        // Caching must never block a live form load.
      }
    }
    return response;
  } catch {
    if (key) {
      const cached = await shell.match(key);
      if (cached) return cached;
    }
    return new Response(OFFLINE_HTML, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }
}

async function handleBackgroundSync(): Promise<void> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new Error("Offline; background sync will retry when the connection returns.");
  }

  const result = await runOutboxSyncCore({
    context: "service-worker",
    emit: (event) => {
      if (
        event.type === "confirmed" ||
        event.type === "queued" ||
        event.type === "needs_attention"
      ) {
        postOutboxChange(event.entry.client_uuid, event.type);
      }
    },
  });

  if (result.queuedCount > 0 || result.stoppedOnRetryable) {
    throw new Error("Queued responses are still waiting to send.");
  }
}

// The Queue constructor installs the Background Sync listener for the exact
// `workbox-background-sync:lce-lead-outbox` tag. Never pushRequest into it:
// the app outbox remains the only durable store for lead PII.
const outboxQueue = new Queue(OUTBOX_QUEUE_NAME, {
  onSync: async () => {
    await handleBackgroundSync();
  },
});

sw.addEventListener("install", () => {
  void sw.skipWaiting();
});

sw.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith("lce-public-") &&
                key !== SHELL_CACHE &&
                key !== ASSET_CACHE,
            )
            .map((key) => caches.delete(key)),
        );
      } catch {
        // Cache cleanup is best-effort.
      }
      await sw.clients.claim();
    })(),
  );
});

sw.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") return;
  const message = data as { type?: unknown; urls?: unknown };

  if (message.type === "REGISTER_OUTBOX_SYNC") {
    event.waitUntil(
      (async () => {
        try {
          await outboxQueue.registerSync();
        } catch {
          // Background Sync may be unsupported or denied; foreground sync remains.
        }
      })(),
    );
    return;
  }

  if (message.type !== "CACHE_URLS" || !Array.isArray(message.urls)) return;
  event.waitUntil(handleCacheUrls(message.urls as unknown[]));
});

sw.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  let url: URL;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.origin !== sw.location.origin) return;
  const pathname = url.pathname;
  if (isForbiddenPath(pathname) || pathname === "/f/sw.js") return;

  if (isAllowedAssetPath(pathname)) {
    event.respondWith(cacheFirstAsset(request));
    return;
  }

  if (request.mode === "navigate" && isAllowedPagePath(pathname)) {
    event.respondWith(networkFirstPage(request, event));
  }
});
