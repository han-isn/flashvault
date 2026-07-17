import available from "@/lib/available-downloads.json";
import { GITHUB_URL } from "@/lib/site";

export const RELEASE_VERSION = import.meta.env.VITE_APP_VERSION ?? "0.1.0";

/** Prefer GitHub Releases so installers work without committing binaries. */
const releaseAsset = (filename: string) =>
  `${GITHUB_URL}/releases/download/v${RELEASE_VERSION}/${filename}`;

const downloadsBase = (
  import.meta.env.VITE_DOWNLOADS_BASE ?? "/downloads"
).replace(/\/$/, "");

/** Unsigned macOS: zip includes app + double-click Open helper. */
export const MACOS_DOWNLOAD_URL =
  import.meta.env.VITE_MACOS_DMG_URL ??
  releaseAsset("FlashVault-macOS.zip");

export const WINDOWS_INSTALLER_URL =
  import.meta.env.VITE_WINDOWS_INSTALLER_URL ??
  releaseAsset("FlashVault-Windows.exe");

export const LINUX_APPIMAGE_URL =
  import.meta.env.VITE_LINUX_APPIMAGE_URL ??
  releaseAsset("FlashVault-Linux.AppImage");

const ALL_DOWNLOADS = [
  {
    id: "macos" as const,
    label: "macOS",
    url: MACOS_DOWNLOAD_URL,
    filename: "FlashVault-macOS.zip",
  },
  {
    id: "windows" as const,
    label: "Windows",
    url: WINDOWS_INSTALLER_URL,
    filename: "FlashVault-Windows.exe",
  },
  {
    id: "linux" as const,
    label: "Linux",
    url: LINUX_APPIMAGE_URL,
    filename: "FlashVault-Linux.AppImage",
  },
] as const;

/**
 * Platforms with a published release asset, or locally synced into
 * `public/downloads/` (dev / Vercel with binaries).
 */
const localAvailable = available as Record<string, boolean>;

export const DOWNLOADS = ALL_DOWNLOADS.filter((item) => {
  if (item.id === "macos") return true; // shipped via GitHub Releases
  return Boolean(localAvailable[item.id]);
});

export const PRIMARY_DOWNLOAD =
  DOWNLOADS.find((item) => item.id === "macos") ?? DOWNLOADS[0];

export const hasMacosDownload = DOWNLOADS.some((item) => item.id === "macos");

/** @deprecated kept for tooling that still syncs into public/downloads */
export const localDownloadsBase = downloadsBase;
