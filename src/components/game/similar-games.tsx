import { useMemo } from "react";
import { Link } from "react-router-dom";
import type { Game } from "@/types";
import { GameCover } from "@/components/game/game-cover";
import { useVaultStore } from "@/stores/vault-store";

type SimilarGamesProps = {
  game: Game;
  limit?: number;
};

export function getSimilarGames(games: Game[], source: Game, limit = 4): Game[] {
  const sourceTags = new Set(source.tags.map((tag) => tag.toLowerCase()));
  const sourceCategories = new Set(source.categories.map((cat) => cat.toLowerCase()));

  const scored = games
    .filter((item) => item.id !== source.id)
    .map((item) => {
      let score = 0;
      if (source.providerId && item.providerId === source.providerId) score += 3;
      for (const tag of item.tags) {
        if (sourceTags.has(tag.toLowerCase())) score += 2;
      }
      for (const category of item.categories) {
        if (sourceCategories.has(category.toLowerCase())) score += 1;
      }
      return { item, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((entry) => entry.item);
}

export function SimilarGames({ game, limit = 4 }: SimilarGamesProps) {
  const games = useVaultStore((state) => state.games);
  const catalogGames = useVaultStore((state) => state.catalogGames);

  const similar = useMemo(() => {
    const pool = [...games, ...catalogGames];
    const seen = new Set<string>();
    const unique: Game[] = [];
    for (const item of pool) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      unique.push(item);
    }
    return getSimilarGames(unique, game, limit);
  }, [games, catalogGames, game, limit]);

  if (similar.length === 0) return null;

  return (
    <div className="space-y-3">
      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-subtle-foreground">
        Similar games
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {similar.map((item) => (
          <Link
            key={item.id}
            to={`/game/${item.id}`}
            className="group overflow-hidden rounded-lg border border-border-subtle bg-panel transition hover:border-border-strong"
          >
            <GameCover game={item} className="aspect-video w-full" />
            <p className="truncate px-2 py-2 text-sm font-medium group-hover:text-accent">
              {item.title}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
