import { openUrl } from "@tauri-apps/plugin-opener";
import { ExternalLink, RefreshCw, Trash2, Download } from "lucide-react";
import { toast } from "sonner";
import type { Game } from "@/types";
import { Button } from "@/components/ui/button";
import { isTauri } from "@/lib/env";
import { useVaultStore } from "@/stores/vault-store";

type PlayerErrorRecoveryProps = {
  game: Game;
  errorMessage?: string;
  onRetry?: () => void;
};

export function PlayerErrorRecovery({
  game,
  errorMessage,
  onRetry,
}: PlayerErrorRecoveryProps) {
  const queueDownload = useVaultStore((state) => state.queueDownload);
  const deleteLocalCopy = useVaultStore((state) => state.deleteLocalCopy);
  const resetGameStatus = useVaultStore((state) => state.resetGameStatus);

  return (
    <div className="flashvault-scanlines flex h-full min-h-[420px] items-center justify-center px-6 text-center">
      <div className="max-w-md space-y-4">
        <p className="text-base font-medium text-destructive">This game could not be loaded.</p>
        {errorMessage ? (
          <p className="text-sm text-muted-foreground">{errorMessage}</p>
        ) : (
          <p className="text-sm text-muted-foreground">
            Try opening the source, re-downloading, or importing a local SWF.
          </p>
        )}
        <div className="flex flex-wrap justify-center gap-2">
          {onRetry ? (
            <Button size="sm" variant="secondary" onClick={onRetry}>
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </Button>
          ) : null}
          {game.downloadUrl ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                void queueDownload(game.id).then((ok) => {
                  toast[ok ? "success" : "message"](ok ? "Download queued" : "Already downloading");
                });
              }}
            >
              <Download className="h-3.5 w-3.5" />
              Re-download
            </Button>
          ) : null}
          {game.sourceUrl ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                if (isTauri()) {
                  void openUrl(game.sourceUrl!);
                } else {
                  window.open(game.sourceUrl, "_blank", "noopener,noreferrer");
                }
              }}
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open source
            </Button>
          ) : null}
          {game.localFilePath ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                void deleteLocalCopy(game.id).then(() => {
                  toast.success("Local copy removed");
                  void resetGameStatus(game.id);
                });
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete local file
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
