/**
 * Production build into dist/, ready to serve from any path: every URL in the
 * output is relative.
 */
import type { Dirent } from "node:fs";
import { cp, readdir, rm } from "node:fs/promises";
import { join, relative } from "node:path";

const root: string = new URL("..", import.meta.url).pathname;
const dist: string = join(root, "dist");

await rm(dist, { recursive: true, force: true });

// Bun.build rejects, and so fails this script, when something does not bundle.
await Bun.build({
  entrypoints: [join(root, "src/index.html")],
  outdir: dist,
  minify: true,
});

// The manifest names its icons by fixed paths, which the bundler doesn't
// rewrite, so they are copied as they are. The page's own icons are bundled
// (and hashed) from index.html.
for (const name of ["pwa-192.png", "pwa-512.png", "maskable-512.png"]) {
  await cp(join(root, "src/icons", name), join(dist, "icons", name));
}

const entries: Dirent[] = await readdir(dist, {
  recursive: true,
  withFileTypes: true,
});
const files: string[] = entries
  .filter((entry: Dirent) => entry.isFile())
  .map((entry: Dirent) => relative(dist, join(entry.parentPath, entry.name)))
  .toSorted();

// The cache name changes whenever any file does, so a new deploy never mixes
// its files with those of the previous one.
const hasher: Bun.CryptoHasher = new Bun.CryptoHasher("sha256");
for (const file of files) {
  hasher.update(file);
  hasher.update(await Bun.file(join(dist, file)).bytes());
}
const version: string = hasher.digest("hex").slice(0, 12);

// Built on its own because it needs a fixed name in the app's root: that is
// where installed copies look for an update.
await Bun.build({
  entrypoints: [join(root, "src/sw.ts")],
  outdir: dist,
  minify: true,
  define: {
    APP_PRECACHE: JSON.stringify(files.map((file: string) => `./${file}`)),
    APP_VERSION: JSON.stringify(version),
  },
});

console.log(`dist/ ready, version ${version}`);
for (const file of [...files, "sw.js"]) {
  const kb: number = Bun.file(join(dist, file)).size / 1024;
  console.log(`  ${file.padEnd(32)} ${kb.toFixed(1)} KB`);
}
