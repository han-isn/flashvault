import { useEffect } from "react";
import { isTauri } from "@/lib/env";
import { useVaultStore } from "@/stores/vault-store";

export function useDownloadSimulator() {
  const tickDownloads = useVaultStore((state) => state.tickDownloads);

  useEffect(() => {
    if (isTauri()) return;

    const interval = window.setInterval(() => {
      tickDownloads();
    }, 1200);

    return () => window.clearInterval(interval);
  }, [tickDownloads]);
}
