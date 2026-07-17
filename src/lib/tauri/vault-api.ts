import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { Collection, Download, Game } from "@/types";

export type VaultInfo = {
  path: string;
  gameCount: number;
  storageBytes: number;
};

export type DownloadProgressEvent = {
  downloadId: string;
  gameId: string;
  progress: number;
  downloadedBytes: number;
  totalBytes?: number;
  status: string;
  error?: string;
};

export type StorageBreakdown = {
  gamesBytes: number;
  gameCount: number;
  catalogCacheEntries: number;
};

export type ResolvedCatalogSwf = {
  remoteUrl: string;
  localFilePath?: string | null;
};

export const vaultApi = {
  getVaultInfo: () => invoke<VaultInfo>("get_vault_info"),
  listGames: () => invoke<Game[]>("list_vault_games"),
  getGame: (gameId: string) => invoke<Game | null>("get_vault_game", { gameId }),
  saveGame: (game: Game) => invoke<Game>("save_vault_game", { game }),
  toggleFavorite: (gameId: string) => invoke<boolean>("toggle_favorite", { gameId }),
  recordPlay: (gameId: string) => invoke<Game>("record_play", { gameId }),
  listCollections: () => invoke<Collection[]>("list_collections"),
  createCollection: (name: string, description?: string) =>
    invoke<Collection>("create_collection", { name, description }),
  addGameToCollection: (collectionId: string, gameId: string) =>
    invoke<void>("add_game_to_collection", { collectionId, gameId }),
  removeGameFromCollection: (collectionId: string, gameId: string) =>
    invoke<void>("remove_game_from_collection", { collectionId, gameId }),
  updateCollection: (collectionId: string, name: string, description?: string) =>
    invoke<Collection>("update_collection", { collectionId, name, description }),
  deleteCollection: (collectionId: string) =>
    invoke<void>("delete_collection", { collectionId }),
  listDownloads: () => invoke<Download[]>("list_downloads"),
  importSwf: (sourcePath: string, title?: string) =>
    invoke<Game>("import_swf", { sourcePath, title }),
  queueDownload: (gameId: string, title: string, url: string) =>
    invoke<Download>("queue_download", { gameId, title, url }),
  retryDownload: (downloadId: string) =>
    invoke<Download>("retry_download", { downloadId }),
  deleteDownload: (downloadId: string) =>
    invoke<void>("delete_download", { downloadId }),
  deleteGame: (gameId: string) => invoke<void>("delete_vault_game", { gameId }),
  exportVault: () => invoke<string>("export_vault"),
  importVault: (json: string) =>
    invoke<{ importedGames: number; importedCollections: number }>("import_vault", { json }),
  importVaultFile: (path: string) =>
    invoke<{ importedGames: number; importedCollections: number }>("import_vault_file", {
      path,
    }),
  fetchProviderCatalog: (
    providerId: string,
    query?: string,
    limit?: number,
    offset?: number,
  ) =>
    invoke<Game[]>("fetch_provider_catalog", { providerId, query, limit, offset }),
  fetchAllProviderCatalog: (query?: string, limit?: number, offset?: number) =>
    invoke<Game[]>("fetch_all_provider_catalog", { query, limit, offset }),
  resolveCatalogSwf: (gameId: string, providerId: string, providerGameId: string) =>
    invoke<ResolvedCatalogSwf | null>("resolve_catalog_swf", {
      gameId,
      providerId,
      providerGameId,
    }),
  cancelDownload: (downloadId: string) =>
    invoke<void>("cancel_download", { downloadId }),
  pauseDownload: (downloadId: string) =>
    invoke<void>("pause_download", { downloadId }),
  onDownloadProgress: (handler: (event: DownloadProgressEvent) => void) =>
    listen<DownloadProgressEvent>("download-progress", (payload) => {
      handler(payload.payload);
    }),
  updateGameMetadata: (input: {
    gameId: string;
    title?: string;
    description?: string;
    tags?: string[];
  }) => invoke<Game>("update_game_metadata", { input }),
  updateGameCover: (gameId: string, sourcePath: string) =>
    invoke<Game>("update_game_cover", { gameId, sourcePath }),
  setGameStatus: (gameId: string, status: string) =>
    invoke<Game>("set_game_status", { gameId, status }),
  deleteLocalCopy: (gameId: string) => invoke<Game>("delete_local_copy", { gameId }),
  clearCatalogCache: () => invoke<number>("clear_catalog_cache"),
  listAppPreferences: () =>
    invoke<Record<string, string>>("list_app_preferences"),
  setAppPreference: (key: string, value: string) =>
    invoke<void>("set_app_preference", { key, value }),
  listSwfInFolder: (folderPath: string) =>
    invoke<string[]>("list_swf_in_folder", { folderPath }),
  getStorageBreakdown: () => invoke<StorageBreakdown>("get_storage_breakdown"),
};
