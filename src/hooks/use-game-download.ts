import { useMemo, useState } from "react";
import { toast } from "sonner";
import type { Game } from "@/types";
import {
  findDownloadForGame,
  findRelatedVaultGame,
  getGameDownloadPhase,
  type GameDownloadPhase,
} from "@/lib/game-download";
import { useVaultStore } from "@/stores/vault-store";

type UseGameDownloadOptions = {
  catalog?: boolean;
};

export function useGameDownload(game: Game, options: UseGameDownloadOptions = {}) {
  const games = useVaultStore((state) => state.games);
  const downloads = useVaultStore((state) => state.downloads);
  const queueDownload = useVaultStore((state) => state.queueDownload);
  const resolveCatalogSwf = useVaultStore((state) => state.resolveCatalogSwf);
  const retryDownload = useVaultStore((state) => state.retryDownload);

  const [preparing, setPreparing] = useState(false);

  const vaultGame = useMemo(
    () => findRelatedVaultGame(game, games),
    [game, games],
  );

  const download = useMemo(
    () => findDownloadForGame(game, games, downloads),
    [game, games, downloads],
  );

  const phase = useMemo(
    () =>
      getGameDownloadPhase({
        preparing,
        game,
        vaultGame,
        download,
      }),
    [preparing, game, vaultGame, download],
  );

  const progress = download?.progress ?? 0;
  const playGameId = vaultGame?.id ?? game.id;
  const canDownload = Boolean(
    game.downloadUrl || game.providerGameId || options.catalog,
  );

  const startDownload = async () => {
    if (phase === "offline" || phase === "completed") return false;

    setPreparing(true);
    try {
      let target = game;
      if (options.catalog) {
        target = await resolveCatalogSwf(game);
        if (!target.downloadUrl) {
          toast.error("No downloadable file found for this game");
          return false;
        }
      }

      const queued = await queueDownload(target.id);
      if (!queued) {
        toast.message("Already downloading", { description: game.title });
        return false;
      }
      return true;
    } catch {
      toast.error("Could not start download");
      return false;
    } finally {
      setPreparing(false);
    }
  };

  const retry = async () => {
    if (!download) return false;
    await retryDownload(download.id);
    return true;
  };

  return {
    phase,
    progress,
    download,
    vaultGame,
    playGameId,
    canDownload,
    startDownload,
    retry,
  };
}

export type { GameDownloadPhase };
