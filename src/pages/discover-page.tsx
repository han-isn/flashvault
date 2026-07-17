import { useEffect, useMemo, useState } from "react";
import { Compass, Loader2 } from "lucide-react";
import { GameGrid } from "@/components/game/game-grid";
import { GameCardSkeleton } from "@/components/game/game-card-skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { SortChip } from "@/components/ui/filter-chip";
import { PageMeta } from "@/components/ui/filter-panel";
import { Button } from "@/components/ui/button";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useInfiniteScroll } from "@/hooks/use-infinite-scroll";
import { filterGames, useVaultStore } from "@/stores/vault-store";
import { sortGames, type GameSort } from "@/lib/sort-games";
import { useProviderCatalog } from "@/hooks/use-provider-catalog";
import { isTauri } from "@/lib/env";

const CATALOG_PROVIDER = "flashpoint-archive";

export function DiscoverPage() {
  const catalogGames = useVaultStore((state) => state.catalogGames);
  const catalogLoading = useVaultStore((state) => state.catalogLoading);
  const catalogError = useVaultStore((state) => state.catalogError);
  const searchQuery = useVaultStore((state) => state.searchQuery);
  const [sort, setSort] = useState<GameSort>("title");
  const [refreshNonce, setRefreshNonce] = useState(0);
  const debouncedQuery = useDebouncedValue(searchQuery, 200);
  const trimmedQuery = debouncedQuery.trim();

  const providerId = isTauri() ? CATALOG_PROVIDER : undefined;
  const isSearching = trimmedQuery.length >= 1;

  useEffect(() => {
    setSort(isSearching ? "relevance" : "title");
  }, [isSearching]);

  const {
    catalogMode,
    isDemo,
    hasMore,
    loadMore,
    loadingMore,
    refresh,
  } = useProviderCatalog(providerId, refreshNonce);

  const filteredGames = useMemo(() => {
    const queryForFilter = isTauri() ? undefined : searchQuery;
    const filtered = filterGames(catalogGames, {
      query: queryForFilter,
      providerId,
    });
    return sortGames(filtered, sort);
  }, [catalogGames, searchQuery, providerId, sort]);

  const infiniteEnabled =
    !isDemo && !catalogError && hasMore && filteredGames.length > 0;

  const sentinelRef = useInfiniteScroll({
    enabled: infiniteEnabled,
    loading: loadingMore || catalogLoading,
    onLoadMore: loadMore,
  });

  const statusLine = useMemo(() => {
    if (catalogLoading && filteredGames.length === 0) {
      return catalogMode === "search" ? "Searching…" : "Loading…";
    }
    if (catalogLoading) return "Updating…";
    if (catalogMode === "search" && trimmedQuery.length >= 1) {
      return `${filteredGames.length}${hasMore ? "+" : ""} results`;
    }
    return `${filteredGames.length}${hasMore ? "+" : ""} titles`;
  }, [
    catalogLoading,
    catalogMode,
    filteredGames.length,
    hasMore,
    trimmedQuery,
  ]);

  const sortOptions = (
    catalogMode === "search"
      ? ([
          { id: "relevance", label: "Best match" },
          { id: "title", label: "Title" },
        ] as const)
      : ([
          { id: "title", label: "Title" },
          { id: "recent", label: "Recent" },
        ] as const)
  );

  return (
    <div className="space-y-5">
      {catalogError ? (
        <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-muted-foreground">
          <span className="min-w-0 flex-1">{catalogError}</span>
          <Button
            size="sm"
            variant="secondary"
            className="shrink-0"
            disabled={catalogLoading}
            onClick={() => {
              refresh();
              setRefreshNonce((value) => value + 1);
            }}
          >
            Retry
          </Button>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <PageMeta className="flex items-center gap-2">
          {catalogLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          <span>{statusLine}</span>
        </PageMeta>

        <div className="flex items-center gap-0.5 rounded-lg border border-border-subtle bg-panel/40 p-1">
          {sortOptions.map((item) => (
            <SortChip
              key={item.id}
              active={sort === item.id}
              onClick={() => setSort(item.id)}
              label={item.label}
            />
          ))}
        </div>
      </div>

      {catalogLoading && filteredGames.length === 0 ? (
        <GameCardSkeleton />
      ) : (
        <>
          <GameGrid
            games={filteredGames}
            surface="discover"
            empty={
              <EmptyState
                icon={Compass}
                title={
                  catalogMode === "search" && trimmedQuery.length >= 1
                    ? "No results"
                    : "No matches"
                }
                description={
                  catalogMode === "search" && trimmedQuery.length >= 1
                    ? `Nothing matched “${trimmedQuery}”.`
                    : "Try a different search."
                }
                action={
                  catalogMode === "search" && trimmedQuery.length >= 1 ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => useVaultStore.getState().setSearchQuery("")}
                    >
                      Clear search
                    </Button>
                  ) : undefined
                }
              />
            }
          />

          {infiniteEnabled ? (
            <div
              ref={sentinelRef}
              className="flex h-12 items-center justify-center py-4"
              aria-hidden
            >
              {loadingMore ? (
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
