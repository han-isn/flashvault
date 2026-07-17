import available from "@/lib/available-downloads.json";
import { GITHUB_URL } from "@/lib/site";

export const RELEASE_VERSION = import.meta.env.VITE_APP_VERSION ?? "0.1.0";

/** Optional Windows/Linux assets when published (macOS is Homebrew-only on the site). */
const releaseAsset = (filename: string) =>
  `${GITHUB_URL}/releases/download/v${RELEASE_VERSION}/${filename}`;

export const WINDOWS_INSTALLER_URL =
  import.meta.env.VITE_WINDOWS_INSTALLER_URL ??
  releaseAsset("FlashVault-Windows.exe");

export const LINUX_APPIMAGE_URL =
  import.meta.env.VITE_LINUX_APPIMAGE_URL ??
  releaseAsset("FlashVault-Linux.AppImage");

const ALL_DOWNLOADS = [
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

const localAvailable = available as Record<string, boolean>;

/** Direct downloads shown on the site — never includes macOS (Homebrew only). */
export const DOWNLOADS = ALL_DOWNLOADS.filter((item) =>
  Boolean(localAvailable[item.id]),
);
