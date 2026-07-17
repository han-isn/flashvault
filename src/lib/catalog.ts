import type { Game } from "@/types";

/** Stable id for seeding the local library from catalog metadata. */
export function catalogGameToLibraryGame(catalogGame: Game): Game {
  const now = new Date().toISOString();
  const hasLocal = Boolean(catalogGame.localFilePath);
  return {
    ...catalogGame,
    providerGameId: catalogGame.providerGameId ?? catalogGame.id,
    isFavorite: false,
    isDownloaded: hasLocal || catalogGame.isDownloaded,
    isImported: false,
    playCount: 0,
    lastPlayedAt: undefined,
    // Keep any already-resolved SWF cache / URLs from Discover play.
    localFilePath: catalogGame.localFilePath,
    playableUrl: catalogGame.playableUrl,
    downloadUrl: catalogGame.downloadUrl,
    createdAt: catalogGame.createdAt ?? now,
    updatedAt: now,
    status:
      catalogGame.downloadUrl && catalogGame.status === "playable-online"
        ? "downloadable"
        : catalogGame.status,
  };
}

export function catalogGameToVaultGame(catalogGame: Game): Game {
  const now = new Date().toISOString();
  const hasLocal = Boolean(catalogGame.localFilePath);
  return {
    ...catalogGame,
    id: `vault-${catalogGame.id}-${Date.now()}`,
    providerGameId: catalogGame.providerGameId ?? catalogGame.id,
    isFavorite: false,
    isDownloaded: hasLocal || catalogGame.isDownloaded,
    isImported: false,
    playCount: 0,
    lastPlayedAt: undefined,
    localFilePath: catalogGame.localFilePath,
    playableUrl: catalogGame.playableUrl,
    downloadUrl: catalogGame.downloadUrl,
    createdAt: now,
    updatedAt: now,
    status:
      catalogGame.downloadUrl && catalogGame.status === "playable-online"
        ? "downloadable"
        : catalogGame.status,
  };
}
