import type { Game } from "@/types";

export type CompatibilityLevel =
  | "verified"
  | "likely"
  | "online"
  | "unknown"
  | "broken";

const labels: Record<CompatibilityLevel, string> = {
  verified: "Verified",
  likely: "Likely",
  online: "Online only",
  unknown: "Untested",
  broken: "Broken",
};

export function getCompatibilityLevel(game: Game): CompatibilityLevel {
  if (game.status === "broken" || game.status === "unavailable") {
    return "broken";
  }
  if (game.status === "playable-online") {
    return "online";
  }
  if (
    (game.isDownloaded || game.isImported || game.status === "downloaded") &&
    game.playCount > 0
  ) {
    return "verified";
  }
  if (game.isDownloaded || game.isImported || game.status === "downloaded") {
    return "likely";
  }
  return "unknown";
}

export function getCompatibilityLabel(level: CompatibilityLevel): string {
  return labels[level];
}

export function getCompatibilityHint(game: Game): string | undefined {
  const level = getCompatibilityLevel(game);
  if (level === "verified") {
    return game.playCount > 1
      ? `Played ${game.playCount} times locally`
      : "Played successfully in Ruffle";
  }
  if (level === "likely") {
    return "Offline file ready — not played yet";
  }
  if (level === "online") {
    return "Streams from source — needs internet";
  }
  if (level === "broken") {
    return game.description?.includes("Ruffle")
      ? game.description
      : "Failed during last playback attempt";
  }
  if (level === "unknown") {
    return "Download or import to test offline";
  }
  return undefined;
}
