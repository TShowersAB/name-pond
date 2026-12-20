// Copies the web app (repo root) into ios-app/www so Capacitor can bundle it.
// The repo root is the single source of truth: edit index.html there, never in www/.
import { cpSync, rmSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const out = join(here, "..", "www");
const files = [
  "index.html", "sound.js", "states.js", "curated.js", "names.json", "states.json", "fonts.css", "fonts",
  "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "favicon-32.png",
  "LICENSE-usbabynames.txt", "LICENSE-dxdc-babynames.txt",
];
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const f of files) {
  const src = join(root, f);
  if (!existsSync(src)) { console.error(`missing ${f}`); process.exit(1); }
  cpSync(src, join(out, f), { recursive: true });
}
console.log(`Copied ${files.length} items into ios-app/www`);
