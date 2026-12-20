/**
 * Dev server with hot reload, using Bun's HTML imports. It listens on every
 * interface, so a phone on the same network can open it too.
 */
import { basename, join } from "node:path";
import index from "../src/index.html";

const icons: string = new URL("../src/icons", import.meta.url).pathname;

const server: Bun.Server<undefined> = Bun.serve({
  port: Number(process.env.PORT ?? 6001),
  hostname: "0.0.0.0",
  development: { hmr: true, console: true },
  routes: {
    "/": index,
    // The manifest's start URL and icons are relative to the manifest itself,
    // and this is where Bun's dev server puts it.
    "/_bun/asset/": index,
    "/_bun/asset/icons/:name": (
      req: Bun.BunRequest<"/_bun/asset/icons/:name">,
    ) =>
      // Only the file name: the parameter can hold an encoded "../", and this
      // server is open to the whole network.
      new Response(Bun.file(join(icons, basename(req.params.name)))),
  },
  fetch(): Response {
    return new Response("Not found", { status: 404 });
  },
});

console.log(`Type Advantage dev server on http://localhost:${server.port}/`);
