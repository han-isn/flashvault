import type { Game } from "@/types";

export type GameSort = "relevance" | "recent" | "title" | "played" | "provider";

export function sortGames(games: Game[], sort: GameSort) {
  const copy = [...games];

  switch (sort) {
    case "relevance":
      // Keep API / ranking order (critical for search).
      return copy;
    case "title":
      return copy.sort((a, b) => a.title.localeCompare(b.title));
    case "played":
      return copy.sort((a, b) => b.playCount - a.playCount);
    case "provider":
      return copy.sort((a, b) =>
        (a.providerId ?? "").localeCompare(b.providerId ?? ""),
      );
    case "recent":
    default:
      return copy.sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );
  }
}
