import { describe, expect, it } from "vitest";
import { remapSaveEntries, solMatchTokens } from "@/lib/game-saves";

describe("solMatchTokens", () => {
  it("always includes vault game path tokens", () => {
    const tokens = solMatchTokens("game-123");
    expect(tokens.some((t) => t.includes("games/game-123/"))).toBe(true);
  });

  it("adds host+directory from movie URL", () => {
    const tokens = solMatchTokens(
      "game-123",
      "https://asset.localhost/Users/x/games/game-123/game.swf",
    );
    expect(tokens).toContain("asset.localhost/Users/x/games/game-123/");
  });
});

describe("remapSaveEntries", () => {
  it("rewrites SharedObject keys when the movie host changes", () => {
    const entries = {
      "old.host/games/foo/save": "Yg==",
      "unrelated": "nope",
    };
    const remapped = remapSaveEntries(
      entries,
      "https://old.host/games/foo/game.swf",
      "https://new.host/games/foo/game.swf",
    );
    expect(remapped["new.host/games/foo/save"]).toBe("Yg==");
    expect(remapped.unrelated).toBe("nope");
  });
});
