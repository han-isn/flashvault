import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Layers3 } from "lucide-react";
import { GameGrid } from "@/components/game/game-grid";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterChip, SortChip } from "@/components/ui/filter-chip";
import { FilterPanel, PageMeta } from "@/components/ui/filter-panel";
import { filterGames, useVaultStore } from "@/stores/vault-store";
import { sortGames, type GameSort } from "@/lib/sort-games";

const filters = [
  { id: "all", label: "All" },
  { id: "downloaded", label: "Offline" },
  { id: "imported", label: "Imported" },
  { id: "favorites", label: "Favorites" },
  { id: "broken", label: "Broken" },
] as const;

const sorts: { id: GameSort; label: string }[] = [
  { id: "recent", label: "Recent" },
  { id: "title", label: "Title" },
  { id: "played", label: "Most played" },
  { id: "provider", label: "Provider" },
];

type VaultFilter = (typeof filters)[number]["id"];

export function VaultPage() {
  const games = useVaultStore((state) => state.games);
  const searchQuery = useVaultStore((state) => state.searchQuery);
  const [activeFilter, setActiveFilter] = useState<VaultFilter>("all");
  const [sort, setSort] = useState<GameSort>("recent");

  const filteredGames = useMemo(() => {
    const base = filterGames(games, { query: searchQuery });

    const filtered = (() => {
      switch (activeFilter) {
        case "downloaded":
          return base.filter((game) => game.isDownloaded);
        case "imported":
          return base.filter((game) => game.isImported);
        case "favorites":
          return base.filter((game) => game.isFavorite);
        case "broken":
          return base.filter((game) => game.status === "broken");
        default:
          return base;
      }
    })();

    return sortGames(filtered, sort);
  }, [games, searchQuery, activeFilter, sort]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterPanel className="flex-1">
          {filters.map((filter) => (
            <FilterChip
              key={filter.id}
              active={activeFilter === filter.id}
              onClick={() => setActiveFilter(filter.id)}
              label={filter.label}
            />
          ))}
        </FilterPanel>

        <div className="flex items-center gap-0.5 rounded-lg border border-border-subtle bg-panel/40 p-1">
          {sorts.map((item) => (
            <SortChip
              key={item.id}
              active={sort === item.id}
              onClick={() => setSort(item.id)}
              label={item.label}
            />
          ))}
        </div>
      </div>

      <PageMeta className="tabular-nums">
        {filteredGames.length} {filteredGames.length === 1 ? "game" : "games"}
      </PageMeta>

      <GameGrid
        games={filteredGames}
        surface="library"
        empty={
          <EmptyState
            icon={Layers3}
            title={searchQuery ? "No matches" : "Library is empty"}
            description={
              searchQuery
                ? `Nothing matches “${searchQuery}”.`
                : "Save games from Discover, or import a SWF."
            }
            action={
              searchQuery ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => useVaultStore.getState().setSearchQuery("")}
                >
                  Clear
                </Button>
              ) : (
                <Button size="sm" asChild>
                  <Link to="/discover">Discover</Link>
                </Button>
              )
            }
          />
        }
      />
    </div>
  );
}
