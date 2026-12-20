/**
 * Service worker: precaches the whole app so it opens offline, and swaps in a
 * new version as soon as one is deployed.
 *
 * `scripts/build.ts` fills in the two constants below. Paths are relative to
 * the registration scope, so the app works under any base path.
 */

declare const APP_PRECACHE: string[];
declare const APP_VERSION: string;

// The service worker globals, typed locally: the WebWorker lib clashes with the
// DOM lib the rest of the app compiles against.
interface ExtendableEvent extends Event {
  waitUntil(promise: Promise<unknown>): void;
}

interface FetchEvent extends ExtendableEvent {
  request: Request;
  respondWith(response: Promise<Response>): void;
}

interface Worker {
  addEventListener(
    type: "install" | "activate",
    listener: (event: ExtendableEvent) => void,
  ): void;
  addEventListener(type: "fetch", listener: (event: FetchEvent) => void): void;
  skipWaiting(): Promise<void>;
  clients: { claim(): Promise<void> };
  registration: { scope: string };
}

const worker = self as unknown as Worker;
const SCOPE: string = worker.registration.scope;
const CACHE_PREFIX = "type-adventage-";
const CACHE = `${CACHE_PREFIX}${APP_VERSION}`;
const INDEX: string = resolve("./index.html");

/**
 * The cache of the Workbox worker this one replaced. Phones that installed the
 * app back then still have it.
 */
const WORKBOX_CACHE = `workbox-precache-v2-${SCOPE}`;

function resolve(path: string): string {
  return new URL(path, SCOPE).href;
}

async function install(): Promise<void> {
  const cache: Cache = await caches.open(CACHE);
  // Bypass the HTTP cache: GitHub Pages sends max-age=600, and an old
  // index.html from there would point at files this deploy removed.
  await cache.addAll(
    APP_PRECACHE.map(
      (path: string) => new Request(resolve(path), { cache: "reload" }),
    ),
  );
  await worker.skipWaiting();
}

async function activate(): Promise<void> {
  // Other apps share this origin, so only delete caches known to be ours.
  const names: string[] = await caches.keys();
  const stale: string[] = names.filter(
    (name: string) =>
      name === WORKBOX_CACHE ||
      (name.startsWith(CACHE_PREFIX) && name !== CACHE),
  );
  await Promise.all(stale.map((name: string) => caches.delete(name)));
  await worker.clients.claim();
}

async function respond(request: Request): Promise<Response> {
  const cache: Cache = await caches.open(CACHE);
  // The app is one page: its scope URL and index.html. Deeper paths go to the
  // network, because the page's relative URLs would not resolve from there.
  const path: string = request.url.split(/[?#]/)[0];
  const isApp: boolean =
    request.mode === "navigate" && (path === SCOPE || path === INDEX);
  const cached: Response | undefined = await cache.match(
    isApp ? INDEX : request,
    { ignoreSearch: true },
  );
  return cached ?? fetch(request);
}

worker.addEventListener("install", (event: ExtendableEvent) => {
  event.waitUntil(install());
});

worker.addEventListener("activate", (event: ExtendableEvent) => {
  event.waitUntil(activate());
});

worker.addEventListener("fetch", (event: FetchEvent) => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(SCOPE)) return;
  event.respondWith(respond(request));
});
