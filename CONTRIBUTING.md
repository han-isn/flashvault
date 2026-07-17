# Contributing to FlashVault

Thanks for helping keep Flash-era games playable.

## Setup

```bash
npm install
npm run tauri dev        # desktop app → http://localhost:3004
npm run dev              # UI-only browser demo (curated samples, no real vault)
npm run dev:landing      # marketing site → http://localhost:3005
```

Requirements: Node.js 20+, Rust stable (`rustup`).

## Checks before a PR

```bash
npm test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
npm run build --prefix landing
```

## Scope notes

- **Catalog:** Flashpoint Archive is the only live Discover provider. Prefer improving that path over adding new scrapers unless discussed first.
- **Local-first:** No accounts or cloud sync in v1. Keep personal data on disk.
- **Browser vs desktop:** `npm run dev` seeds in-memory demos. Desktop (`tauri`) must not auto-seed the real library.
- Match existing TypeScript/Rust style; keep diffs focused.

## Pull requests

1. Branch from `main`.
2. One concern per PR when possible.
3. Describe the change and how you tested it (desktop smoke is ideal for player/download work).

## Code of conduct

Be respectful. See [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md).
