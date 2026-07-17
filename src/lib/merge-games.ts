import type { Game } from "@/types";

export function gameLibraryKey(game: Game) {
  return game.providerGameId ?? game.id;
}
