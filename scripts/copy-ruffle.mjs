import { cpSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(root, "node_modules/@ruffle-rs/ruffle");
const destination = join(root, "public/ruffle");

if (!existsSync(source)) {
  console.warn("[copy-ruffle] @ruffle-rs/ruffle not installed, skipping");
  process.exit(0);
}

mkdirSync(destination, { recursive: true });

for (const file of readdirSync(source)) {
  if (/\.(js|wasm)$/.test(file)) {
    cpSync(join(source, file), join(destination, file));
  }
}

console.log(`[copy-ruffle] copied Ruffle assets to public/ruffle`);
