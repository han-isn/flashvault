import { useCallback, useEffect, useState } from "react";
import type { Game } from "@/types";
import { isTauri } from "@/lib/env";
import { useVaultStore } from "@/stores/vault-store";

function hasPlayableSource(game: Game) {
  return Boolean(game.localFilePath || game.playableUrl || game.downloadUrl);
}

export function useCatalogPlay(game: Game | undefined) {
  const resolveCatalogSwf = useVaultStore((state) => state.resolveCatalogSwf);
  const getCatalogGameById = useVaultStore((state) => state.getCatalogGameById);
  const [resolving, setResolving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resolvedGame = game?.id ? getCatalogGameById(game.id) ?? game : game;

  const ensurePlayable = useCallback(async (): Promise<Game | null> => {
    if (!game) return null;

    const current = getCatalogGameById(game.id) ?? game;

    // Already have a playable source — don't block the player on re-cache.
    if (hasPlayableSource(current)) {
      if (
        isTauri() &&
        !current.localFilePath &&
        current.providerId &&
        current.providerGameId
      ) {
        // Best-effort background cache; ignore failures.
        void resolveCatalogSwf(current).catch(() => undefined);
      }
      return current;
    }

    if (!current.providerId || !current.providerGameId) {
      setError("No Flash SWF found for this title");
      return null;
    }

    setResolving(true);
    setError(null);
    try {
      const target = await resolveCatalogSwf(current);
      if (!hasPlayableSource(target)) {
        setError("No Flash SWF found for this title");
        return null;
      }
      return target;
    } catch {
      setError("Could not load the game file");
      return null;
    } finally {
      setResolving(false);
    }
  }, [game, getCatalogGameById, resolveCatalogSwf]);

  useEffect(() => {
    setError(null);
  }, [game?.id]);

  return {
    game: resolvedGame,
    resolving,
    error,
    ensurePlayable,
    canPlay: Boolean(
      resolvedGame && hasPlayableSource(resolvedGame),
    ),
    needsResolve: Boolean(
      resolvedGame && !hasPlayableSource(resolvedGame),
    ),
  };
}

export async function prepareCatalogGameForPlay(
  game: Game,
  resolveCatalogSwf: (game: Game) => Promise<Game>,
): Promise<Game | null> {
  // Already playable — don't fail the session if a background re-cache fails.
  if (hasPlayableSource(game)) {
    if (
      isTauri() &&
      !game.localFilePath &&
      game.providerId &&
      game.providerGameId
    ) {
      void resolveCatalogSwf(game).catch(() => undefined);
    }
    return game;
  }

  if (!game.providerId || !game.providerGameId) {
    return null;
  }

  if (!isTauri()) {
    return null;
  }

  try {
    const resolved = await resolveCatalogSwf(game);
    if (hasPlayableSource(resolved)) {
      return resolved;
    }
  } catch {
    // fall through
  }

  return null;
}
