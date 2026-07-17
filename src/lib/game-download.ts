import type { Download, Game } from "@/types";

export type GameDownloadPhase =
  | "idle"
  | "preparing"
  | "queued"
  | "downloading"
  | "paused"
  | "completed"
  | "failed"
  | "offline";

export function findRelatedVaultGame(
  game: Pick<Game, "id" | "providerGameId">,
  games: Game[],
) {
  return games.find(
    (item) =>
      item.id === game.id ||
      (game.providerGameId &&
        item.providerGameId === game.providerGameId &&
        item.providerGameId.length > 0),
  );
}

export function findDownloadForGame(
  game: Pick<Game, "id" | "providerGameId">,
  games: Game[],
  downloads: Download[],
) {
  const vaultGame = findRelatedVaultGame(game, games);
  if (!vaultGame) return undefined;
  return downloads.find((item) => item.gameId === vaultGame.id);
}

export function getGameDownloadPhase(input: {
  preparing: boolean;
  game: Pick<Game, "isDownloaded">;
  vaultGame?: Pick<Game, "isDownloaded">;
  download?: Download;
}): GameDownloadPhase {
  const { preparing, game, vaultGame, download } = input;

  if (preparing) return "preparing";
  if (vaultGame?.isDownloaded || game.isDownloaded) return "offline";

  if (!download) return "idle";

  switch (download.status) {
    case "downloading":
      return "downloading";
    case "paused":
      return "paused";
    case "queued":
      return "queued";
    case "completed":
      return "completed";
    case "failed":
      return "failed";
    default:
      return "idle";
  }
}

export function isActiveDownloadPhase(phase: GameDownloadPhase) {
  return (
    phase === "preparing" ||
    phase === "queued" ||
    phase === "downloading" ||
    phase === "paused"
  );
}

export function getDownloadProgressLabel(phase: GameDownloadPhase, progress: number) {
  switch (phase) {
    case "preparing":
      return "Preparing…";
    case "queued":
      return "Queued…";
    case "paused":
      return `Paused ${progress}%`;
    case "downloading":
      return progress > 0 ? `${progress}%` : "Downloading…";
    case "completed":
    case "offline":
      return "Offline";
    case "failed":
      return "Failed";
    default:
      return "Keep offline";
  }
}
