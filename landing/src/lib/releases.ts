import available from "@/lib/available-downloads.json";

export const RELEASE_VERSION = import.meta.env.VITE_APP_VERSION ?? "0.1.0";

/** Installers are served from the landing site’s `public/downloads/`. */
const downloadsBase = (
  import.meta.env.VITE_DOWNLOADS_BASE ?? "/downloads"
).replace(/\/$/, "");

/** Unsigned macOS: zip includes app + double-click Open helper. */
export const MACOS_DOWNLOAD_URL =
  import.meta.env.VITE_MACOS_DMG_URL ??
  `${downloadsBase}/FlashVault-macOS.zip`;

export const WINDOWS_INSTALLER_URL =
  import.meta.env.VITE_WINDOWS_INSTALLER_URL ??
  `${downloadsBase}/FlashVault-Windows.exe`;

export const LINUX_APPIMAGE_URL =
  import.meta.env.VITE_LINUX_APPIMAGE_URL ??
  `${downloadsBase}/FlashVault-Linux.AppImage`;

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

/** Only platforms that were synced into `public/downloads/`. */
export const DOWNLOADS = ALL_DOWNLOADS.filter((item) => available[item.id]);

export const PRIMARY_DOWNLOAD =
  DOWNLOADS.find((item) => item.id === "macos") ?? DOWNLOADS[0];

export const hasMacosDownload = DOWNLOADS.some((item) => item.id === "macos");
