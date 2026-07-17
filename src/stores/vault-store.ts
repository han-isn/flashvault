import { create } from "zustand";
import {
  curatedCatalogGames,
  demoVaultGames,
} from "@/data/curated-catalog";
import { catalogGameToLibraryGame } from "@/lib/catalog";
import { clearAllGameSaveSlots } from "@/lib/game-saves";
import { isTauri } from "@/lib/env";
import { vaultApi, type DownloadProgressEvent } from "@/lib/tauri/vault-api";
import type { Collection, Download, DownloadStatus, Game, GameStatus } from "@/types";

type VaultStore = {
  catalogGames: Game[];
  games: Game[];
  collections: Collection[];
  downloads: Download[];
  vaultPath?: string;
  isHydrated: boolean;
  hydrateError: string | null;
  catalogLoading: boolean;
  catalogError: string | null;
  storageBytes?: number;
  searchQuery: string;
  importDialogOpen: boolean;
  createCollectionDialogOpen: boolean;
  setSearchQuery: (query: string) => void;
  setImportDialogOpen: (open: boolean) => void;
  setCreateCollectionDialogOpen: (open: boolean) => void;
  setCatalogGames: (games: Game[]) => void;
  setCatalogLoading: (loading: boolean) => void;
  setCatalogError: (error: string | null) => void;
  hydrate: () => Promise<void>;
  seedLibraryIfEmpty: () => Promise<void>;
  refreshVault: () => Promise<void>;
  getGameById: (gameId: string) => Game | undefined;
  getCatalogGameById: (gameId: string) => Game | undefined;
  getUnifiedGameById: (gameId: string) => Game | undefined;
  getProviderName: (providerId?: string) => string;
  toggleFavorite: (gameId: string) => Promise<boolean>;
  addToVault: (gameId: string) => Promise<{ game: Game; created: boolean } | undefined>;
  queueDownload: (gameId: string) => Promise<boolean>;
  retryDownload: (downloadId: string) => Promise<void>;
  deleteDownload: (downloadId: string) => Promise<void>;
  deleteGame: (gameId: string) => Promise<void>;
  importGame: (input: {
    title: string;
    fileName: string;
    sourcePath?: string;
  }) => Promise<Game | undefined>;
  importGames: (
    files: { title: string; fileName: string; sourcePath: string }[],
  ) => Promise<{ imported: Game[]; skipped: string[] }>;
  markGameBroken: (gameId: string, note?: string) => Promise<void>;
  recordPlay: (gameId: string) => Promise<void>;
  createCollection: (name: string, description?: string) => Promise<Collection | undefined>;
  addGameToCollection: (collectionId: string, gameId: string) => Promise<void>;
  removeGameFromCollection: (collectionId: string, gameId: string) => Promise<void>;
  updateCollection: (
    collectionId: string,
    name: string,
    description?: string,
  ) => Promise<Collection | undefined>;
  deleteCollection: (collectionId: string) => Promise<void>;
  exportVault: () => Promise<string | undefined>;
  importVault: (json: string) => Promise<{ importedGames: number; importedCollections: number } | undefined>;
  resolveCatalogSwf: (game: Game) => Promise<Game>;
  cancelDownload: (downloadId: string) => Promise<void>;
  pauseDownload: (downloadId: string) => Promise<void>;
  applyDownloadProgress: (event: DownloadProgressEvent) => void;
  tickDownloads: () => void;
  preferences: Record<string, string>;
  loadPreferences: () => Promise<void>;
  setPreference: (key: string, value: string) => Promise<void>;
  getDisabledProviders: () => string[];
  setDisabledProviders: (ids: string[]) => Promise<void>;
  updateGameMetadata: (
    gameId: string,
    patch: { title?: string; description?: string; tags?: string[] },
  ) => Promise<Game | undefined>;
  updateGameCover: (gameId: string, sourcePath: string) => Promise<Game | undefined>;
  deleteLocalCopy: (gameId: string) => Promise<Game | undefined>;
  clearCatalogCache: () => Promise<number>;
  resetGameStatus: (gameId: string) => Promise<void>;
};

const DEFAULT_DISABLED_PROVIDERS = [] as const;

const providerNames: Record<string, string> = {
  "flashpoint-archive": "Flashpoint Archive",
  "user-import": "User Import",
};

async function persistGame(game: Game) {
  if (!isTauri()) return game;
  return vaultApi.saveGame(game);
}

export const useVaultStore = create<VaultStore>((set, get) => ({
  catalogGames: curatedCatalogGames,
  games: isTauri() ? [] : demoVaultGames,
  collections: [],
  downloads: [],
  vaultPath: undefined,
  isHydrated: !isTauri(),
  hydrateError: null,
  catalogLoading: false,
  catalogError: null,
  storageBytes: undefined,
  searchQuery: "",
  importDialogOpen: false,
  createCollectionDialogOpen: false,
  preferences: {},

  setSearchQuery: (query) => set({ searchQuery: query }),
  setImportDialogOpen: (open) => set({ importDialogOpen: open }),
  setCreateCollectionDialogOpen: (open) => set({ createCollectionDialogOpen: open }),
  setCatalogGames: (games) => set({ catalogGames: games }),
  setCatalogLoading: (loading) => set({ catalogLoading: loading }),
  setCatalogError: (error) => set({ catalogError: error }),

  hydrate: async () => {
    if (!isTauri()) {
      await get().seedLibraryIfEmpty();
      set({ isHydrated: true });
      return;
    }

    try {
      const [games, collections, downloads, info, preferences] = await Promise.all([
        vaultApi.listGames(),
        vaultApi.listCollections(),
        vaultApi.listDownloads(),
        vaultApi.getVaultInfo(),
        vaultApi.listAppPreferences(),
      ]);

      set({
        games,
        collections,
        downloads,
        vaultPath: info.path,
        storageBytes: info.storageBytes,
        preferences,
        isHydrated: true,
        hydrateError: null,
      });
    } catch (error) {
      console.error("Vault hydrate failed", error);
      set({
        isHydrated: true,
        hydrateError:
          error instanceof Error ? error.message : "Could not load your library",
      });
    }
  },

  /** Browser demo only — never write curated samples into the real desktop library. */
  seedLibraryIfEmpty: async () => {
    if (isTauri() || get().games.length > 0) return;
    set({ games: curatedCatalogGames.map(catalogGameToLibraryGame) });
  },

  refreshVault: async () => {
    if (!isTauri()) return;
    const [games, collections, downloads] = await Promise.all([
      vaultApi.listGames(),
      vaultApi.listCollections(),
      vaultApi.listDownloads(),
    ]);
    set({ games, collections, downloads });
  },

  getGameById: (gameId) => get().games.find((game) => game.id === gameId),

  getCatalogGameById: (gameId) =>
    get().catalogGames.find((game) => game.id === gameId),

  getUnifiedGameById: (gameId) =>
    get().getGameById(gameId) ?? get().getCatalogGameById(gameId),

  getProviderName: (providerId) =>
    providerId ? providerNames[providerId] ?? providerId : "Unknown",

  toggleFavorite: async (gameId) => {
    if (isTauri()) {
      const next = await vaultApi.toggleFavorite(gameId);
      await get().refreshVault();
      return next;
    }

    const game = get().getGameById(gameId);
    if (!game) return false;
    set((state) => ({
      games: state.games.map((item) =>
        item.id === gameId ? { ...item, isFavorite: !item.isFavorite } : item,
      ),
    }));
    return !game.isFavorite;
  },

  addToVault: async (gameId) => {
    let source =
      get().getCatalogGameById(gameId) ?? get().getGameById(gameId);
    if (!source) return undefined;
    const sourceId = source.id;
    const sourceProviderGameId = source.providerGameId;

    const existing = get().games.find(
      (game) =>
        game.id === sourceId ||
        (sourceProviderGameId &&
          game.providerGameId === sourceProviderGameId),
    );
    if (existing) {
      // Backfill SWF fields if the vault row was saved before resolve.
      if (
        !existing.localFilePath &&
        !existing.playableUrl &&
        !existing.downloadUrl &&
        source.providerId &&
        source.providerGameId
      ) {
        const resolved = await get().resolveCatalogSwf(source);
        if (
          resolved.localFilePath ||
          resolved.playableUrl ||
          resolved.downloadUrl
        ) {
          const patched: Game = {
            ...existing,
            playableUrl: resolved.playableUrl ?? existing.playableUrl,
            downloadUrl: resolved.downloadUrl ?? existing.downloadUrl,
            localFilePath: resolved.localFilePath ?? existing.localFilePath,
            isDownloaded: Boolean(
              resolved.localFilePath ?? existing.localFilePath,
            ),
            updatedAt: new Date().toISOString(),
          };
          await persistGame(patched);
          if (isTauri()) await get().refreshVault();
          else {
            set((state) => ({
              games: state.games.map((item) =>
                item.id === patched.id ? patched : item,
              ),
            }));
          }
          return {
            game: get().games.find((item) => item.id === patched.id) ?? patched,
            created: false,
          };
        }
      }
      return { game: existing, created: false };
    }

    // Resolve SWF before persisting so Play from library works immediately.
    if (
      !source.localFilePath &&
      !source.playableUrl &&
      !source.downloadUrl &&
      source.providerId &&
      source.providerGameId
    ) {
      source = await get().resolveCatalogSwf(source);
    }

    const vaultGame = catalogGameToLibraryGame(source);
    const saved = await persistGame(vaultGame);

    if (isTauri()) {
      await get().refreshVault();
      const game =
        get().games.find((item) => item.id === saved.id) ?? saved;
      return { game, created: true };
    }

    set((state) => ({ games: [saved, ...state.games] }));
    return { game: saved, created: true };
  },

  queueDownload: async (gameId) => {
    const game =
      get().getGameById(gameId) ??
      get().getCatalogGameById(gameId) ??
      (await get().addToVault(gameId))?.game;

    if (!game?.downloadUrl) return false;

    if (isTauri()) {
      await vaultApi.queueDownload(game.id, game.title, game.downloadUrl);
      await get().refreshVault();
      return true;
    }

    const existing = get().downloads.find(
      (download) =>
        download.gameId === game.id &&
        (download.status === "queued" || download.status === "downloading"),
    );
    if (existing) return false;

    const download: Download = {
      id: `dl-${Date.now()}`,
      gameId: game.id,
      title: game.title,
      url: game.downloadUrl,
      status: "queued",
      progress: 0,
      totalBytes: 3_500_000,
      downloadedBytes: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    set((state) => ({
      downloads: [download, ...state.downloads],
    }));
    return true;
  },

  retryDownload: async (downloadId) => {
    if (isTauri()) {
      await vaultApi.retryDownload(downloadId);
      await get().refreshVault();
      return;
    }

    set((state) => ({
      downloads: state.downloads.map((download) =>
        download.id === downloadId
          ? {
              ...download,
              status: "queued",
              progress: 0,
              downloadedBytes: 0,
              error: undefined,
              updatedAt: new Date().toISOString(),
            }
          : download,
      ),
    }));
  },

  deleteDownload: async (downloadId) => {
    if (isTauri()) {
      await vaultApi.deleteDownload(downloadId);
      await get().refreshVault();
      return;
    }

    set((state) => ({
      downloads: state.downloads.filter((download) => download.id !== downloadId),
    }));
  },

  deleteGame: async (gameId) => {
    await clearAllGameSaveSlots(gameId);

    if (isTauri()) {
      await vaultApi.deleteGame(gameId);
      await get().refreshVault();
      return;
    }

    set((state) => ({
      games: state.games.filter((game) => game.id !== gameId),
      collections: state.collections.map((collection) => ({
        ...collection,
        gameIds: collection.gameIds.filter((id) => id !== gameId),
      })),
      downloads: state.downloads.filter((download) => download.gameId !== gameId),
    }));
  },

  importGame: async ({ title, fileName, sourcePath }) => {
    if (isTauri() && sourcePath) {
      try {
        const game = await vaultApi.importSwf(sourcePath, title || fileName);
        await get().refreshVault();
        return game;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (message.toLowerCase().includes("duplicate")) {
          throw new Error("This SWF is already in your vault");
        }
        throw error;
      }
    }

    const now = new Date().toISOString();
    const game: Game = {
      id: `game-${Date.now()}`,
      title: title.trim() || fileName.replace(/\.swf$/i, ""),
      description: "Imported from your local library.",
      providerId: "user-import",
      sourceType: "imported",
      localFilePath: `~/Library/Application Support/FlashVault/games/game-${Date.now()}/${fileName}`,
      tags: ["imported"],
      categories: ["Arcade"],
      status: "imported",
      isFavorite: false,
      isDownloaded: false,
      isImported: true,
      playCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    set((state) => ({
      games: [game, ...state.games],
      importDialogOpen: false,
    }));
    return game;
  },

  importGames: async (files) => {
    const imported: Game[] = [];
    const skipped: string[] = [];

    for (const file of files) {
      try {
        const game = await get().importGame(file);
        if (game) imported.push(game);
      } catch {
        skipped.push(file.fileName);
      }
    }

    return { imported, skipped };
  },

  markGameBroken: async (gameId, note) => {
    const game = get().getGameById(gameId);
    if (!game || game.status === "broken") return;

    if (isTauri()) {
      await vaultApi.setGameStatus(gameId, "broken");
      if (note) {
        await vaultApi.updateGameMetadata({ gameId, description: note });
      }
      await get().refreshVault();
      return;
    }

    const updated: Game = {
      ...game,
      status: "broken",
      description: note ?? game.description,
      updatedAt: new Date().toISOString(),
    };

    set((state) => ({
      games: state.games.map((item) => (item.id === gameId ? updated : item)),
    }));
  },

  recordPlay: async (gameId) => {
    if (isTauri()) {
      await vaultApi.recordPlay(gameId);
      await get().refreshVault();
      return;
    }

    set((state) => ({
      games: state.games.map((game) =>
        game.id === gameId
          ? {
              ...game,
              playCount: game.playCount + 1,
              lastPlayedAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            }
          : game,
      ),
    }));
  },

  createCollection: async (name, description) => {
    if (isTauri()) {
      const collection = await vaultApi.createCollection(name, description);
      await get().refreshVault();
      return collection;
    }

    const now = new Date().toISOString();
    const collection: Collection = {
      id: `col-${Date.now()}`,
      name,
      description,
      gameIds: [],
      createdAt: now,
      updatedAt: now,
    };

    set((state) => ({
      collections: [collection, ...state.collections],
    }));
    return collection;
  },

  addGameToCollection: async (collectionId, gameId) => {
    if (isTauri()) {
      await vaultApi.addGameToCollection(collectionId, gameId);
      await get().refreshVault();
      return;
    }

    set((state) => ({
      collections: state.collections.map((collection) =>
        collection.id === collectionId
          ? {
              ...collection,
              gameIds: collection.gameIds.includes(gameId)
                ? collection.gameIds
                : [gameId, ...collection.gameIds],
              updatedAt: new Date().toISOString(),
            }
          : collection,
      ),
    }));
  },

  removeGameFromCollection: async (collectionId, gameId) => {
    if (isTauri()) {
      await vaultApi.removeGameFromCollection(collectionId, gameId);
      await get().refreshVault();
      return;
    }

    set((state) => ({
      collections: state.collections.map((collection) =>
        collection.id === collectionId
          ? {
              ...collection,
              gameIds: collection.gameIds.filter((id) => id !== gameId),
              updatedAt: new Date().toISOString(),
            }
          : collection,
      ),
    }));
  },

  updateCollection: async (collectionId, name, description) => {
    if (isTauri()) {
      const collection = await vaultApi.updateCollection(collectionId, name, description);
      await get().refreshVault();
      return collection;
    }

    const now = new Date().toISOString();
    let updated: Collection | undefined;
    set((state) => ({
      collections: state.collections.map((collection) => {
        if (collection.id !== collectionId) return collection;
        updated = { ...collection, name, description, updatedAt: now };
        return updated;
      }),
    }));
    return updated;
  },

  deleteCollection: async (collectionId) => {
    if (isTauri()) {
      await vaultApi.deleteCollection(collectionId);
      await get().refreshVault();
      return;
    }

    set((state) => ({
      collections: state.collections.filter((collection) => collection.id !== collectionId),
    }));
  },

  exportVault: async () => {
    if (isTauri()) {
      return vaultApi.exportVault();
    }

    const { games, collections, downloads } = get();
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        games,
        collections,
        downloads,
      },
      null,
      2,
    );
  },

  importVault: async (json) => {
    if (isTauri()) {
      const result = await vaultApi.importVault(json);
      await get().refreshVault();
      return result;
    }

    try {
      const payload = JSON.parse(json) as {
        games?: Game[];
        collections?: Collection[];
      };
      if (payload.games?.length) {
        set((state) => ({
          games: [...payload.games!, ...state.games],
        }));
      }
      if (payload.collections?.length) {
        set((state) => ({
          collections: [...payload.collections!, ...state.collections],
        }));
      }
      return {
        importedGames: payload.games?.length ?? 0,
        importedCollections: payload.collections?.length ?? 0,
      };
    } catch {
      return undefined;
    }
  },

  resolveCatalogSwf: async (game) => {
    if (!game.providerId || !game.providerGameId || !isTauri()) {
      return game;
    }
    if (game.localFilePath) {
      return game;
    }

    // Prefer vault id for cache key when this title is already in the library.
    const vaultMatch = get().games.find(
      (item) =>
        item.id === game.id ||
        (game.providerGameId && item.providerGameId === game.providerGameId),
    );
    const resolveId = vaultMatch?.id ?? game.id;

    const resolved = await vaultApi.resolveCatalogSwf(
      resolveId,
      game.providerId,
      game.providerGameId,
    );
    if (!resolved?.remoteUrl) return game;

    const next: Game = {
      ...game,
      playableUrl: resolved.remoteUrl,
      downloadUrl: resolved.remoteUrl,
      localFilePath: resolved.localFilePath || undefined,
      isDownloaded: Boolean(resolved.localFilePath),
      status: "downloadable",
      updatedAt: new Date().toISOString(),
    };

    set((state) => ({
      catalogGames: state.catalogGames.map((item) =>
        item.id === game.id ||
        (game.providerGameId && item.providerGameId === game.providerGameId)
          ? {
              ...item,
              playableUrl: next.playableUrl,
              downloadUrl: next.downloadUrl,
              localFilePath: next.localFilePath ?? item.localFilePath,
              status: next.status,
              updatedAt: next.updatedAt,
            }
          : item,
      ),
      games: state.games.map((item) =>
        item.id === resolveId ||
        (game.providerGameId && item.providerGameId === game.providerGameId)
          ? {
              ...item,
              playableUrl: next.playableUrl,
              downloadUrl: next.downloadUrl,
              localFilePath: next.localFilePath ?? item.localFilePath,
              isDownloaded:
                Boolean(next.localFilePath) || item.isDownloaded,
              status: next.status,
              updatedAt: next.updatedAt,
            }
          : item,
      ),
    }));

    // Persist vault row so Play after Save survives refresh.
    if (vaultMatch) {
      const patched =
        get().games.find((item) => item.id === vaultMatch.id) ?? {
          ...vaultMatch,
          playableUrl: next.playableUrl,
          downloadUrl: next.downloadUrl,
          localFilePath: next.localFilePath ?? vaultMatch.localFilePath,
          isDownloaded: Boolean(next.localFilePath) || vaultMatch.isDownloaded,
          status: next.status,
          updatedAt: next.updatedAt,
        };
      await persistGame(patched);
    }

    return next;
  },

  cancelDownload: async (downloadId) => {
    if (isTauri()) {
      await vaultApi.cancelDownload(downloadId);
      await get().refreshVault();
      return;
    }

    set((state) => ({
      downloads: state.downloads.filter((download) => download.id !== downloadId),
    }));
  },

  pauseDownload: async (downloadId) => {
    if (isTauri()) {
      await vaultApi.pauseDownload(downloadId);
      await get().refreshVault();
      return;
    }

    set((state) => ({
      downloads: state.downloads.map((download) =>
        download.id === downloadId
          ? {
              ...download,
              status: "paused",
              updatedAt: new Date().toISOString(),
            }
          : download,
      ),
    }));
  },

  applyDownloadProgress: (event) => {
    set((state) => {
      const downloads = state.downloads.map((download) =>
        download.id === event.downloadId
          ? {
              ...download,
              progress: event.progress,
              downloadedBytes: event.downloadedBytes,
              totalBytes: event.totalBytes,
              status: event.status as Download["status"],
              error: event.error,
              updatedAt: new Date().toISOString(),
            }
          : download,
      );

      const games =
        event.status === "completed"
          ? state.games.map((game) =>
              game.id === event.gameId
                ? {
                    ...game,
                    isDownloaded: true,
                    status: "downloaded" as GameStatus,
                    updatedAt: new Date().toISOString(),
                  }
                : game,
            )
          : state.games;

      return { downloads, games };
    });

    if (isTauri() && (event.status === "completed" || event.status === "failed")) {
      void get().refreshVault();
    }
  },

  tickDownloads: () => {
    if (isTauri()) return;

    set((state) => {
      const completedGameIds = new Set<string>();
      let changed = false;

      const downloads = state.downloads.map((download) => {
        if (download.status === "queued") {
          changed = true;
          return {
            ...download,
            status: "downloading" as DownloadStatus,
            updatedAt: new Date().toISOString(),
          };
        }

        if (download.status !== "downloading") return download;

        const total = download.totalBytes ?? 3_500_000;
        const increment = Math.floor(total * 0.1 * Math.random() + 180_000);
        const downloadedBytes = Math.min(
          (download.downloadedBytes ?? 0) + increment,
          total,
        );
        const progress = Math.min(100, Math.round((downloadedBytes / total) * 100));
        changed = true;

        if (progress >= 100) {
          completedGameIds.add(download.gameId);
          return {
            ...download,
            status: "completed" as DownloadStatus,
            progress: 100,
            downloadedBytes: total,
            updatedAt: new Date().toISOString(),
          };
        }

        return {
          ...download,
          progress,
          downloadedBytes,
          updatedAt: new Date().toISOString(),
        };
      });

      if (!changed) return state;

      const games =
        completedGameIds.size > 0
          ? state.games.map((game) =>
              completedGameIds.has(game.id)
                ? {
                    ...game,
                    isDownloaded: true,
                    status: "downloaded" as GameStatus,
                    updatedAt: new Date().toISOString(),
                  }
                : game,
            )
          : state.games;

      return { downloads, games };
    });
  },

  loadPreferences: async () => {
    if (!isTauri()) return;
    const preferences = await vaultApi.listAppPreferences();
    set({ preferences });
  },

  setPreference: async (key, value) => {
    if (isTauri()) {
      await vaultApi.setAppPreference(key, value);
      await get().loadPreferences();
      return;
    }
    set((state) => ({
      preferences: { ...state.preferences, [key]: value },
    }));
  },

  getDisabledProviders: () => {
    const raw = get().preferences.disabled_providers;
    if (!raw) return [...DEFAULT_DISABLED_PROVIDERS];
    try {
      return JSON.parse(raw) as string[];
    } catch {
      return [...DEFAULT_DISABLED_PROVIDERS];
    }
  },

  setDisabledProviders: async (ids) => {
    await get().setPreference("disabled_providers", JSON.stringify(ids));
  },

  updateGameMetadata: async (gameId, patch) => {
    if (isTauri()) {
      const game = await vaultApi.updateGameMetadata({ gameId, ...patch });
      await get().refreshVault();
      return game;
    }
    const game = get().getGameById(gameId);
    if (!game) return undefined;
    const updated: Game = {
      ...game,
      title: patch.title?.trim() || game.title,
      description: patch.description ?? game.description,
      tags: patch.tags ?? game.tags,
      updatedAt: new Date().toISOString(),
    };
    set((state) => ({
      games: state.games.map((item) => (item.id === gameId ? updated : item)),
    }));
    return updated;
  },

  updateGameCover: async (gameId, sourcePath) => {
    if (isTauri()) {
      const game = await vaultApi.updateGameCover(gameId, sourcePath);
      await get().refreshVault();
      return game;
    }
    return get().getGameById(gameId);
  },

  deleteLocalCopy: async (gameId) => {
    if (isTauri()) {
      const game = await vaultApi.deleteLocalCopy(gameId);
      await get().refreshVault();
      return game;
    }
    const game = get().getGameById(gameId);
    if (!game) return undefined;
    const updated: Game = {
      ...game,
      localFilePath: undefined,
      isDownloaded: false,
      status: "downloadable",
      updatedAt: new Date().toISOString(),
    };
    set((state) => ({
      games: state.games.map((item) => (item.id === gameId ? updated : item)),
    }));
    return updated;
  },

  clearCatalogCache: async () => {
    if (isTauri()) {
      return vaultApi.clearCatalogCache();
    }
    return 0;
  },

  resetGameStatus: async (gameId) => {
    const game = get().getGameById(gameId);
    if (!game) return;
    let status: GameStatus = "playable-online";
    if (game.isDownloaded) status = "downloaded";
    else if (game.isImported) status = "imported";
    else if (game.downloadUrl) status = "downloadable";

    if (isTauri()) {
      await vaultApi.setGameStatus(gameId, status);
      await get().refreshVault();
      return;
    }

    set((state) => ({
      games: state.games.map((item) =>
        item.id === gameId ? { ...item, status, updatedAt: new Date().toISOString() } : item,
      ),
    }));
  },
}));

export function filterGames(
  games: Game[],
  {
    query,
    providerId,
    category,
    favoritesOnly,
    downloadedOnly,
    status,
  }: {
    query?: string;
    providerId?: string;
    category?: string;
    favoritesOnly?: boolean;
    downloadedOnly?: boolean;
    status?: GameStatus;
  },
) {
  const normalizedQuery = query?.trim().toLowerCase();

  return games.filter((game) => {
    if (providerId && game.providerId !== providerId) return false;
    if (category && !game.categories.includes(category)) return false;
    if (favoritesOnly && !game.isFavorite) return false;
    if (downloadedOnly && !game.isDownloaded) return false;
    if (status && game.status !== status) return false;

    if (!normalizedQuery) return true;

    const haystack = [
      game.title,
      game.description ?? "",
      ...game.tags,
      ...game.categories,
    ]
      .join(" ")
      .toLowerCase();

    return haystack.includes(normalizedQuery);
  });
}
