import { useEffect, useRef } from "react";
import { isTauri } from "@/lib/env";
import { vaultApi } from "@/lib/tauri/vault-api";
import { useVaultStore } from "@/stores/vault-store";

export function useVaultBootstrap() {
  const hydrate = useVaultStore((state) => state.hydrate);
  const applyDownloadProgress = useVaultStore((state) => state.applyDownloadProgress);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (!isTauri()) return;

    let unlisten: (() => void) | undefined;

    void vaultApi.onDownloadProgress((event) => {
      applyDownloadProgress(event);
    }).then((dispose) => {
      unlisten = dispose;
    });

    return () => {
      unlisten?.();
    };
  }, [applyDownloadProgress]);
}
