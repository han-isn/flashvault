import {
  chmodSync,
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "landing/public/downloads");
const bundleDir = join(root, "src-tauri/target/release/bundle");
const availablePath = join(root, "landing/src/lib/available-downloads.json");

/** Gatekeeper helper bundled inside FlashVault-macOS.zip (unsigned builds). */
const MACOS_OPEN_HELPER = `#!/bin/bash
# Double-click after unzipping (unsigned build / Gatekeeper).
set -e
cd "$(dirname "$0")"

APP=""
if [[ -d "./FlashVault.app" ]]; then
  APP="$(pwd)/FlashVault.app"
elif [[ -d "/Applications/FlashVault.app" ]]; then
  APP="/Applications/FlashVault.app"
else
  osascript -e 'display dialog "FlashVault.app not found.\\n\\nPut this file next to FlashVault.app, or drag the app into Applications first." buttons {"OK"} default button 1 with title "FlashVault"'
  exit 1
fi

xattr -cr "$APP" 2>/dev/null || true
open "$APP"
`;

mkdirSync(outDir, { recursive: true });

function findNewest(dir, predicate) {
  if (!existsSync(dir)) return null;
  const matches = readdirSync(dir)
    .filter(predicate)
    .map((name) => {
      const path = join(dir, name);
      return { path, mtime: statSync(path).mtimeMs };
    })
    .sort((a, b) => b.mtime - a.mtime);
  return matches[0]?.path ?? null;
}

function packMacosZip() {
  const appSrc = join(bundleDir, "macos", "FlashVault.app");
  if (!existsSync(appSrc)) return false;

  const staging = join(outDir, ".macos-staging");
  rmSync(staging, { recursive: true, force: true });
  mkdirSync(staging, { recursive: true });

  cpSync(appSrc, join(staging, "FlashVault.app"), { recursive: true });
  const openDest = join(staging, "Open FlashVault.command");
  writeFileSync(openDest, MACOS_OPEN_HELPER, { mode: 0o755 });
  chmodSync(openDest, 0o755);

  const zipPath = join(outDir, "FlashVault-macOS.zip");
  rmSync(zipPath, { force: true });
  execFileSync(
    "zip",
    ["-ry", zipPath, "FlashVault.app", "Open FlashVault.command"],
    { cwd: staging },
  );
  rmSync(staging, { recursive: true, force: true });

  const mb = (statSync(zipPath).size / (1024 * 1024)).toFixed(1);
  console.log(`[sync-downloads] macOS zip → FlashVault-macOS.zip (${mb} MB)`);
  return true;
}

const targets = [
  {
    id: "macos-dmg",
    label: "macOS DMG",
    dest: "FlashVault-macOS.dmg",
    find: () => findNewest(join(bundleDir, "dmg"), (n) => n.endsWith(".dmg")),
  },
  {
    id: "windows",
    label: "Windows installer",
    dest: "FlashVault-Windows.exe",
    find: () =>
      findNewest(join(bundleDir, "nsis"), (n) => n.endsWith("-setup.exe")) ??
      findNewest(join(bundleDir, "nsis"), (n) => n.endsWith(".exe")),
  },
  {
    id: "linux",
    label: "Linux AppImage",
    dest: "FlashVault-Linux.AppImage",
    find: () =>
      findNewest(join(bundleDir, "appimage"), (n) => n.endsWith(".AppImage")),
  },
];

const available = { macos: false, windows: false, linux: false };
let copied = 0;

// Preferred macOS distribution for unsigned builds: zip + Open helper.
if (packMacosZip()) {
  available.macos = true;
  copied += 1;
}

for (const target of targets) {
  const src = target.find();
  if (!src) {
    console.log(`[sync-downloads] skip ${target.label} (not built)`);
    continue;
  }
  const dest = join(outDir, target.dest);
  copyFileSync(src, dest);
  if (target.id === "windows") available.windows = true;
  if (target.id === "linux") available.linux = true;
  // DMG is a fallback artifact; zip is the download button.
  if (target.id === "macos-dmg" && !available.macos) available.macos = true;
  const mb = (statSync(dest).size / (1024 * 1024)).toFixed(1);
  console.log(`[sync-downloads] ${target.label} → ${target.dest} (${mb} MB)`);
  copied += 1;
}

writeFileSync(availablePath, `${JSON.stringify(available, null, 2)}\n`);
console.log(`[sync-downloads] wrote ${availablePath}`);

if (copied === 0) {
  console.warn(
    "[sync-downloads] nothing copied — run `npm run tauri build` first",
  );
  process.exitCode = 1;
} else {
  console.log(
    `[sync-downloads] done (${copied} file${copied === 1 ? "" : "s"}) → landing/public/downloads/`,
  );
}
