# Homebrew tap — FlashVault

Public tap: [`han-isn/homebrew-flashvault`](https://github.com/han-isn/homebrew-flashvault)

## Users

```bash
brew tap han-isn/flashvault
brew trust han-isn/flashvault   # required on newer Homebrew
brew install --cask flashvault
```

## Maintainers

This folder is the source of truth. After a desktop release:

1. Build + sync: `npm run build:all` (or attach `FlashVault-macOS.zip` to a GitHub Release)
2. `shasum -a 256 landing/public/downloads/FlashVault-macOS.zip`
3. Bump `version` + `sha256` in `Casks/flashvault.rb`
4. Copy the cask into the public tap repo and push

```bash
# one-time / refresh tap from this monorepo
git subtree split -P homebrew -b homebrew-tap
# push that branch to han-isn/homebrew-flashvault
```
