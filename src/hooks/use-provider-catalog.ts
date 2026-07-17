import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isTauri } from "@/lib/env";
import { vaultApi } from "@/lib/tauri/vault-api";
import { curatedCatalogGames } from "@/data/curated-catalog";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useVaultStore } from "@/stores/vault-store";
import type { Game } from "@/types";

export const LIVE_PROVIDERS = new Set(["flashpoint-archive"]);

export type CatalogMode = "browse" | "search" | "demo";

/** Page size for infinite scroll — not a hard cap on total results. */
const PAGE_SIZE_BROWSE_ALL = 36;
const PAGE_SIZE_BROWSE_ONE = 24;
const PAGE_SIZE_SEARCH = 36;

function filterCurated(providerId?: string) {
  return providerId
    ? curatedCatalogGames.filter((game) => game.providerId === providerId)
    : curatedCatalogGames;
}

function filterDisabledProviders(games: Game[], disabled: string[]) {
  if (disabled.length === 0) return games;
  return games.filter(
    (game) => !game.providerId || !disabled.includes(game.providerId),
  );
}

function mergeResolvedFields(incoming: Game, existing?: Game): Game {
  if (!existing) return incoming;
  return {
    ...incoming,
    // Keep SWF resolve results across catalog refreshes.
    playableUrl: existing.playableUrl ?? incoming.playableUrl,
    downloadUrl: existing.downloadUrl ?? incoming.downloadUrl,
    localFilePath: existing.localFilePath ?? incoming.localFilePath,
  };
}

function mergeGames(existing: Game[], incoming: Game[]) {
  const byId = new Map(existing.map((game) => [game.id, game]));
  const merged = [...existing];
  for (const game of incoming) {
    const prior = byId.get(game.id);
    if (prior) {
      const index = merged.findIndex((item) => item.id === game.id);
      if (index >= 0) merged[index] = mergeResolvedFields(game, prior);
    } else {
      byId.set(game.id, game);
      merged.push(game);
    }
  }
  return merged;
}

function replaceCatalogPreservingResolved(existing: Game[], incoming: Game[]) {
  const priorById = new Map(existing.map((game) => [game.id, game]));
  return incoming.map((game) => mergeResolvedFields(game, priorById.get(game.id)));
}

export function useProviderCatalog(providerId?: string, refreshNonce = 0) {
  const setCatalogGames = useVaultStore((state) => state.setCatalogGames);
  const setCatalogLoading = useVaultStore((state) => state.setCatalogLoading);
  const setCatalogError = useVaultStore((state) => state.setCatalogError);
  const getDisabledProviders = useVaultStore((state) => state.getDisabledProviders);
  const disabledProvidersKey = useVaultStore(
    (state) => state.preferences.disabled_providers ?? "",
  );
  const searchQuery = useVaultStore((state) => state.searchQuery);
  // Snappy search — still debounced enough to avoid hammering providers.
  const debouncedQuery = useDebouncedValue(searchQuery, 200);
  const trimmedQuery = debouncedQuery.trim();

  const isDemo = !isTauri();
  // Search from the first character so typing feels direct.
  const catalogMode: CatalogMode = isDemo
    ? "demo"
    : trimmedQuery.length >= 1
      ? "search"
      : "browse";

  const limit = useMemo(() => {
    if (catalogMode === "search") return PAGE_SIZE_SEARCH;
    if (!providerId) return PAGE_SIZE_BROWSE_ALL;
    return PAGE_SIZE_BROWSE_ONE;
  }, [catalogMode, providerId]);

  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [internalRefresh, setInternalRefresh] = useState(0);
  const requestIdRef = useRef(0);

  const refresh = useCallback(() => {
    setOffset(0);
    setHasMore(false);
    setInternalRefresh((value) => value + 1);
  }, []);

  useEffect(() => {
    setOffset(0);
    setHasMore(false);
  }, [providerId, debouncedQuery, disabledProvidersKey, refreshNonce]);

  useEffect(() => {
    const disabled = getDisabledProviders();

    if (isDemo) {
      setCatalogError(null);
      setCatalogLoading(false);
      setCatalogGames(filterDisabledProviders(filterCurated(providerId), disabled));
      setHasMore(false);
      return;
    }

    if (providerId && disabled.includes(providerId)) {
      setCatalogError(null);
      setCatalogLoading(false);
      setCatalogGames([]);
      setHasMore(false);
      return;
    }

    if (providerId && !LIVE_PROVIDERS.has(providerId)) {
      setCatalogError(null);
      setCatalogLoading(false);
      setCatalogGames([]);
      setHasMore(false);
      return;
    }

    let cancelled = false;
    const requestId = ++requestIdRef.current;
    const isAppend = offset > 0;
    if (isAppend) {
      setLoadingMore(true);
    } else {
      setCatalogLoading(true);
      setCatalogError(null);
    }

    const queryForRequest = catalogMode === "search" ? trimmedQuery : "";
    const request = providerId
      ? vaultApi.fetchProviderCatalog(
          providerId,
          queryForRequest,
          limit,
          offset,
        )
      : vaultApi.fetchAllProviderCatalog(queryForRequest, limit, offset);

    // Hard ceiling so a stuck provider can never leave Discover spinning forever.
    const timeoutMs = 20_000;
    const timeout = new Promise<never>((_, reject) => {
      window.setTimeout(() => reject(new Error("Catalog request timed out")), timeoutMs);
    });

    void Promise.race([request, timeout])
      .then((games) => {
        if (cancelled || requestId !== requestIdRef.current) return;
        const filtered = filterDisabledProviders(games, disabled);
        // Full page ⇒ more may exist; short page ⇒ end of feed.
        setHasMore(filtered.length >= limit);

        const current = useVaultStore.getState().catalogGames;
        if (isAppend) {
          setCatalogGames(mergeGames(current, filtered));
        } else {
          setCatalogGames(replaceCatalogPreservingResolved(current, filtered));
        }
        setCatalogError(null);
      })
      .catch((error) => {
        if (cancelled || requestId !== requestIdRef.current) return;
        if (!isAppend) {
          setCatalogGames([]);
        }
        setCatalogError(
          error instanceof Error ? error.message : "Could not reach catalog",
        );
        setHasMore(false);
      })
      .finally(() => {
        if (!cancelled && requestId === requestIdRef.current) {
          setCatalogLoading(false);
          setLoadingMore(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    providerId,
    debouncedQuery,
    trimmedQuery,
    catalogMode,
    disabledProvidersKey,
    refreshNonce,
    internalRefresh,
    offset,
    limit,
    isDemo,
    getDisabledProviders,
    setCatalogGames,
    setCatalogLoading,
    setCatalogError,
  ]);

  const loadMore = useCallback(() => {
    if (loadingMore || !hasMore) return;
    setOffset((value) => value + limit);
  }, [hasMore, limit, loadingMore]);

  return {
    catalogMode,
    isDemo,
    hasMore,
    loadMore,
    loadingMore,
    refresh,
    limit,
  };
}
