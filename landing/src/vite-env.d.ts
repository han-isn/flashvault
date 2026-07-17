/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_VERSION?: string;
  readonly VITE_DOWNLOADS_BASE?: string;
  readonly VITE_MACOS_DMG_URL?: string;
  readonly VITE_WINDOWS_INSTALLER_URL?: string;
  readonly VITE_LINUX_APPIMAGE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
