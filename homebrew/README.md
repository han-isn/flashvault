# Homebrew tap (unsigned macOS installs)

Chrome/Gatekeeper hate raw `.zip` / `.dmg` downloads. Homebrew installs via `curl` and can clear quarantine in `postflight` — much less scary for users.

## One-time: public tap repo

Main app repo can stay private. Create a **public** repo named `homebrew-flashvault` containing this `Casks/` folder (GitHub tap naming: `user/homebrew-name`).

```bash
# from this monorepo
git subtree split -P homebrew -b homebrew-tap
# push that branch to a new public repo: sirinserhan/homebrew-flashvault
```

Or copy `Casks/flashvault.rb` into the public tap manually.

## Users

```bash
brew tap sirinserhan/flashvault
brew install --cask flashvault
```

## After each release

1. `npm run sync:downloads`
2. Update `sha256` in `Casks/flashvault.rb` (`shasum -a 256 landing/public/downloads/FlashVault-macOS.zip`)
3. Set `url` / `homepage` to your real site if not `flashvault.vercel.app`
4. Push the tap repo
