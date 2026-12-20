/**
 * Serves dist/ under /type-adventage/, the path GitHub Pages uses, with the
 * service worker live. This is the place to test offline behaviour.
 */
import { join, normalize } from "node:path";

const dist: string = new URL("../dist", import.meta.url).pathname;
const BASE = "/type-adventage/";

const server: Bun.Server<undefined> = Bun.serve({
  port: Number(process.env.PORT ?? 6002),
  hostname: "0.0.0.0",
  async fetch(req: Request): Promise<Response> {
    const { pathname } = new URL(req.url);
    if (!pathname.startsWith(BASE)) return Response.redirect(BASE, 302);
    const path: string = normalize(pathname.slice(BASE.length) || "index.html");
    const file: Bun.BunFile = Bun.file(join(dist, path));
    if (path.startsWith("..") || !(await file.exists())) {
      return new Response("Not found", { status: 404 });
    }
    return new Response(file);
  },
});

console.log(`Type Advantage preview on http://localhost:${server.port}${BASE}`);
