import { useMemo } from "react";
import { Download, FolderOpen, Pause, RotateCcw, Trash2, X } from "lucide-react";
import { Link } from "react-router-dom";
import { openPath } from "@tauri-apps/plugin-opener";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { formatBytes, cn } from "@/lib/utils";
import { isTauri } from "@/lib/env";
import { useVaultStore } from "@/stores/vault-store";
import type { DownloadStatus } from "@/types";

const statusTone: Record<DownloadStatus, string> = {
  queued: "text-subtle-foreground",
  downloading: "text-accent",
  paused: "text-warning",
  failed: "text-destructive",
  completed: "text-success",
};

export function DownloadsPage() {
  const downloads = useVaultStore((state) => state.downloads);
  const searchQuery = useVaultStore((state) => state.searchQuery);
  const games = useVaultStore((state) => state.games);
  const storageBytes = useVaultStore((state) => state.storageBytes);
  const retryDownload = useVaultStore((state) => state.retryDownload);
  const deleteDownload = useVaultStore((state) => state.deleteDownload);
  const cancelDownload = useVaultStore((state) => state.cancelDownload);
  const pauseDownload = useVaultStore((state) => state.pauseDownload);

  const filteredDownloads = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return downloads;
    return downloads.filter(
      (download) =>
        download.title.toLowerCase().includes(query) ||
        download.url.toLowerCase().includes(query),
    );
  }, [downloads, searchQuery]);

  const totalBytes = downloads.reduce(
    (sum, download) => sum + (download.downloadedBytes ?? 0),
    0,
  );

  const vaultBytes = storageBytes ?? totalBytes;
  const storageWarning = vaultBytes > 500 * 1024 * 1024;

  const openLocalFile = async (gameId: string) => {
    const game = games.find((item) => item.id === gameId);
    if (!game?.localFilePath) return;

    if (isTauri()) {
      await openPath(game.localFilePath);
      return;
    }

    window.open(game.playableUrl ?? game.localFilePath, "_blank");
  };

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3 px-0.5">
        <div>
          <p className="text-2xl font-semibold tracking-tight tabular-nums">
            {formatBytes(vaultBytes)}
          </p>
          <p className="mt-1 text-[12px] text-subtle-foreground">
            {downloads.length}{" "}
            {downloads.length === 1 ? "download" : "downloads"}
            {storageWarning ? " · disk getting full" : ""}
          </p>
        </div>
      </div>

      <div className="space-y-2">
        {downloads.length === 0 ? (
          <EmptyState
            icon={Download}
            title="No downloads"
            description="Use Keep offline on a game to queue it here."
            action={
              <Button size="sm" variant="secondary" asChild>
                <Link to="/discover">Discover</Link>
              </Button>
            }
          />
        ) : filteredDownloads.length === 0 ? (
          <EmptyState
            icon={Download}
            title="No matches"
            description={`Nothing matches “${searchQuery}”.`}
            action={
              <Button
                size="sm"
                variant="secondary"
                onClick={() => useVaultStore.getState().setSearchQuery("")}
              >
                Clear
              </Button>
            }
          />
        ) : (
          filteredDownloads.map((download) => (
            <div
              key={download.id}
              className="rounded-xl bg-panel/60 px-4 py-3.5 shadow-[0_1px_0_0_rgb(255_255_255_/_0.04)_inset]"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{download.title}</p>
                  <p
                    className={cn(
                      "mt-1 text-[12px] capitalize tabular-nums",
                      statusTone[download.status],
                    )}
                  >
                    {download.status}
                    {download.status === "downloading" || download.status === "queued"
                      ? ` · ${download.progress}%`
                      : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {download.status === "downloading" || download.status === "queued" ? (
                    <>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          void pauseDownload(download.id);
                        }}
                      >
                        <Pause className="h-3.5 w-3.5" />
                        Pause
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          void cancelDownload(download.id);
                        }}
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  ) : null}
                  {download.status === "paused" || download.status === "failed" ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        void retryDownload(download.id);
                      }}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {download.status === "paused" ? "Resume" : "Retry"}
                    </Button>
                  ) : null}
                  {download.status === "completed" ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void openLocalFile(download.gameId)}
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                      Open
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    onClick={() => {
                      void deleteDownload(download.id);
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {(download.status === "downloading" ||
                download.status === "queued" ||
                download.status === "paused") && (
                <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-accent transition-[width] duration-300 ease-out"
                    style={{ width: `${download.progress}%` }}
                  />
                </div>
              )}

              {download.error ? (
                <p className="mt-2 text-sm text-destructive">{download.error}</p>
              ) : null}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
