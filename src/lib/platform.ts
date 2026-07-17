import { isTauri } from "@/lib/env";

const desktop = isTauri();

/** Runtime platform capabilities — use instead of scattering `isTauri()` checks. */
export const platform = {
  isDesktop: desktop,
  isBrowser: !desktop,
  capabilities: {
    sqliteVault: desktop,
    realDownloads: desktop,
    swfImport: desktop,
    providerCatalog: desktop,
    saveSlots: true,
  },
} as const;

export function whenDesktop<T>(fn: () => T): T | undefined {
  return desktop ? fn() : undefined;
}

export function whenBrowser<T>(fn: () => T): T | undefined {
  return desktop ? undefined : fn();
}
