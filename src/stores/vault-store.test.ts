import { describe, expect, it } from "vitest";
import { filterGames } from "@/stores/vault-store";
import type { Game } from "@/types";

const sample: Game[] = [
  {
    id: "1",
    title: "Tower Defense Classic",
    tags: ["tower-defense"],
    categories: ["Strategy"],
    status: "downloaded",
    sourceType: "downloaded",
    isFavorite: true,
    isDownloaded: true,
    isImported: false,
    playCount: 3,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "2",
    title: "Ragdoll Fun",
    tags: ["physics"],
    categories: ["Arcade"],
    status: "imported",
    sourceType: "imported",
    providerId: "user-import",
    isFavorite: false,
    isDownloaded: false,
    isImported: true,
    playCount: 0,
    createdAt: "2026-01-02T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
  },
];

describe("filterGames", () => {
  it("filters by query across title and tags", () => {
    const result = filterGames(sample, { query: "tower" });
    expect(result).toHaveLength(1);
    expect(result[0]?.id).toBe("1");
  });

  it("filters favorites and downloaded", () => {
    expect(filterGames(sample, { favoritesOnly: true })).toHaveLength(1);
    expect(filterGames(sample, { downloadedOnly: true })).toHaveLength(1);
  });
});

describe("getSimilarGames", () => {
  it("scores shared tags and provider", async () => {
    const { getSimilarGames } = await import("@/components/game/similar-games");
    const similar = getSimilarGames(
      [
        ...sample,
        {
          ...sample[0],
          id: "3",
          title: "Another Tower Game",
          providerId: "flashpoint-archive",
        },
      ],
      sample[0],
      2,
    );
    expect(similar.length).toBeGreaterThan(0);
  });
});
