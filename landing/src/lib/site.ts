/** Public project links — keep in sync with the GitHub repo. */
export const GITHUB_URL = "https://github.com/han-isn/flashvault";
export const GITHUB_ISSUES_URL = `${GITHUB_URL}/issues`;
export const LICENSE_URL = `${GITHUB_URL}/blob/main/LICENSE`;

export const BREW_TAP = "han-isn/flashvault";
export const BREW_INSTALL = `brew tap ${BREW_TAP}
brew trust ${BREW_TAP}
brew install --cask flashvault`;

export const PLATFORMS = [
  {
    id: "macos" as const,
    name: "macOS",
    requirement: "Big Sur or newer",
    status: "supported" as const,
    note: "Homebrew cask or zip download.",
  },
  {
    id: "windows" as const,
    name: "Windows",
    requirement: "Windows 10+",
    status: "source" as const,
    note: "Build from source today; installer coming.",
  },
  {
    id: "linux" as const,
    name: "Linux",
    requirement: "x86_64 desktop",
    status: "source" as const,
    note: "Build from source today; AppImage coming.",
  },
] as const;
