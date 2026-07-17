/** Deterministic placeholder art for curated demo titles (browser + fallback). */
export function getCuratedCoverUrl(gameId: string) {
  return `https://picsum.photos/seed/flashvault-${encodeURIComponent(gameId)}/400/533`;
}

export function withCuratedCover<T extends { id: string; coverUrl?: string }>(game: T): T {
  if (game.coverUrl) return game;
  return { ...game, coverUrl: getCuratedCoverUrl(game.id) };
}
