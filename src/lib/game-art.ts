import type { Game } from "@/types";

const categoryHues: Record<string, number> = {
  Action: 8,
  Arcade: 42,
  Puzzle: 198,
  "Tower Defense": 28,
  Platformer: 162,
  Physics: 210,
  "Point-and-click": 265,
  "Escape Room": 300,
  Ragdoll: 15,
  Racing: 355,
  Strategy: 135,
  Weird: 285,
  RPG: 245,
};

function hashString(value: string) {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

export function getGameCoverHue(game: Pick<Game, "id" | "categories">) {
  const primaryCategory = game.categories[0];
  if (primaryCategory && categoryHues[primaryCategory] !== undefined) {
    return categoryHues[primaryCategory];
  }
  return hashString(game.id) % 360;
}

export function getGameCoverStyle(game: Pick<Game, "id" | "categories" | "title">) {
  const hue = getGameCoverHue(game);
  const accent = (hue + 28) % 360;

  return {
    backgroundImage: [
      `radial-gradient(circle at 18% 22%, hsl(${hue} 62% 52% / 0.42), transparent 42%)`,
      `radial-gradient(circle at 82% 78%, hsl(${accent} 48% 38% / 0.34), transparent 46%)`,
      `linear-gradient(155deg, hsl(${hue} 22% 11%) 0%, hsl(${hue} 16% 7%) 48%, #070708 100%)`,
    ].join(", "),
  };
}

export function getGameInitials(title: string) {
  return title
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}
