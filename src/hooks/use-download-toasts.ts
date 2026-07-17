import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useVaultStore } from "@/stores/vault-store";

export function useDownloadToasts() {
  const downloads = useVaultStore((state) => state.downloads);
  const seen = useRef(new Set<string>());

  useEffect(() => {
    for (const download of downloads) {
      if (download.status !== "completed") continue;
      if (seen.current.has(download.id)) continue;

      seen.current.add(download.id);
      toast.success("Offline ready", { description: download.title });
    }
  }, [downloads]);
}
