# FlashVault

Local-first desktop library for Flash-era games — discover from [Flashpoint Archive](https://flashpointarchive.org/), save offline, and play with [Ruffle](https://ruffle.rs/).

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

## Features

- Browse the Flashpoint Archive catalog
- Play online or keep games offline in your library
- Import local `.swf` files and organize collections
- In-game save slots (local only — no accounts, no cloud)

## Layout

| Package | Path | Description |
|---------|------|-------------|
| Desktop app | `./` | Tauri 2 + React 19 + TypeScript |
| Rust backend | `./src-tauri/` | SQLite library, downloads, Flashpoint provider |
| Landing page | `./landing/` | Marketing site |

## Prerequisites

- Node.js 20+
- Rust stable (`rustup`)

## Development

```bash
npm install
npm run tauri dev        # desktop app → http://localhost:3004
npm run dev              # browser UI demo (curated samples, in-memory only)
npm run dev:landing      # site → http://localhost:3005
```

Library data lives on disk:

- macOS: `~/Library/Application Support/FlashVault`
- Windows: `%APPDATA%\FlashVault`
- Linux: `~/.local/share/FlashVault`

## Tests & build

```bash
npm test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
npm run build --prefix landing
```

Desktop release bundle:

```bash
npm run build:desktop          # tauri build
npm run sync:downloads         # copy installers → landing/public/downloads/ (gitignored)
npm run build:all              # desktop + sync + landing
```

## Install (macOS)

```bash
brew tap han-isn/flashvault
brew trust han-isn/flashvault
brew install --cask flashvault
```

Or download the zip from [GitHub Releases](https://github.com/han-isn/flashvault/releases). Installers under `landing/public/downloads/` are gitignored — use Releases (or `sync:downloads` before a local landing deploy).

Homebrew tap source: [`han-isn/homebrew-flashvault`](https://github.com/han-isn/homebrew-flashvault).

### Scripts

| Command | Description |
|---------|-------------|
| `npm run tauri dev` | Desktop app (dev) |
| `npm run dev` | Browser UI demo |
| `npm run dev:landing` | Landing (dev) |
| `npm run build:desktop` | Tauri production bundle |
| `npm run sync:downloads` | Copy bundles → landing `public/downloads/` |
| `npm run build:landing` | Landing production build |
| `npm run build:all` | Desktop + sync downloads + landing |
| `npm test` | Frontend unit tests |

## Architecture

```
React UI → Zustand → lib/tauri/* → Tauri invoke → commands.rs → db / storage / providers
```

Catalog provider: **Flashpoint Archive** only. User imports are separate (`user-import`).

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md).

## License

MIT — see [LICENSE](./LICENSE).

Flashpoint Archive content and branding belong to their respective owners; FlashVault only links to publicly available catalog data.
