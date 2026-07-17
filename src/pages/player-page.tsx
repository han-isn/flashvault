import { useEffect, useRef, useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { ArrowLeft, Expand, Heart, Loader2, Minimize2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { CompatibilityBadge } from "@/components/game/compatibility-badge";
import { RufflePlayer, type RufflePlayerHandle } from "@/components/player/ruffle-player";
import { PlayerErrorRecovery } from "@/components/player/player-error-recovery";
import { SaveSlotPanel } from "@/components/player/save-slot-panel";
import { getCompatibilityLevel } from "@/lib/game-compatibility";
import {
  clearAllGameSaveSlots,
  clearRuffleSaves,
  flushAutosave,
  readGameSaveSlot,
  type GameSaveSnapshot,
} from "@/lib/game-saves";
import {
  isAppFullscreen,
  setAppFullscreen,
  toggleAppFullscreen,
} from "@/lib/fullscreen";
import { resolvePlayableUrl } from "@/lib/vault-assets";
import { useCatalogPlay } from "@/hooks/use-catalog-play";
import { useGameSaves } from "@/hooks/use-game-saves";
import { useVaultStore } from "@/stores/vault-store";
import type { Game } from "@/types";

type PlayerLocationState = {
  catalogGame?: Game;
};

export function PlayerPage() {
  const { gameId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const isCatalog = searchParams.get("catalog") === "1";
  const slotParam = searchParams.get("slot");
  const activeSlot = slotParam ? Number(slotParam) : null;
  const playerShellRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<RufflePlayerHandle>(null);
  const [playerEpoch, setPlayerEpoch] = useState(0);
  const [immersive, setImmersive] = useState(false);
  const [revealChrome, setRevealChrome] = useState(false);
  const [initialSnapshot, setInitialSnapshot] = useState<
    GameSaveSnapshot | null | undefined
  >(undefined);

  // Location state survives Discover catalog refreshes wiping in-memory fields.
  const locationCatalogGame = (location.state as PlayerLocationState | null)
    ?.catalogGame;
  const seededCatalogGame =
    isCatalog && locationCatalogGame?.id === gameId ? locationCatalogGame : null;

  const rawCatalogGame = useVaultStore((state) =>
    isCatalog ? state.getCatalogGameById(gameId ?? "") : null,
  );
  const rawVaultGame = useVaultStore((state) =>
    !isCatalog ? state.getGameById(gameId ?? "") : null,
  );
  const catalogSource = rawCatalogGame ?? seededCatalogGame ?? undefined;
  const {
    game: catalogGame,
    resolving: catalogResolving,
    error: catalogResolveError,
    ensurePlayable,
  } = useCatalogPlay(catalogSource);

  // Prefer store row, then hook result, then navigation seed.
  const game = isCatalog
    ? catalogGame ?? seededCatalogGame
    : rawVaultGame;

  // Keep resolved SWF fields sticky if Discover refreshes the catalog list.
  useEffect(() => {
    if (!isCatalog || !seededCatalogGame) return;
    const current = useVaultStore.getState().getCatalogGameById(seededCatalogGame.id);
    if (
      current &&
      (current.localFilePath || current.playableUrl) &&
      current.localFilePath === seededCatalogGame.localFilePath &&
      current.playableUrl === seededCatalogGame.playableUrl
    ) {
      return;
    }
    useVaultStore.setState((state) => {
      const exists = state.catalogGames.some((item) => item.id === seededCatalogGame.id);
      return {
        catalogGames: exists
          ? state.catalogGames.map((item) =>
              item.id === seededCatalogGame.id
                ? {
                    ...item,
                    playableUrl: seededCatalogGame.playableUrl ?? item.playableUrl,
                    downloadUrl: seededCatalogGame.downloadUrl ?? item.downloadUrl,
                    localFilePath:
                      seededCatalogGame.localFilePath ?? item.localFilePath,
                  }
                : item,
            )
          : [seededCatalogGame, ...state.catalogGames],
      };
    });
  }, [isCatalog, seededCatalogGame]);

  const toggleFavorite = useVaultStore((state) => state.toggleFavorite);
  const recordPlay = useVaultStore((state) => state.recordPlay);
  const markGameBroken = useVaultStore((state) => state.markGameBroken);
  const resolveCatalogSwf = useVaultStore((state) => state.resolveCatalogSwf);
  const preferences = useVaultStore((state) => state.preferences);
  const [vaultResolving, setVaultResolving] = useState(false);
  const [vaultResolveError, setVaultResolveError] = useState<string | null>(null);

  const movieUrl = game
    ? resolvePlayableUrl(game.localFilePath, game.playableUrl ?? game.downloadUrl)
    : null;

  const {
    slots,
    saveToSlot,
    removeSlot,
    refresh: refreshSaves,
  } = useGameSaves(!isCatalog ? gameId : undefined, movieUrl);

  useEffect(() => {
    if (!isCatalog || !catalogSource) return;
    // Already playable — mount Ruffle immediately (re-cache is best-effort).
    if (
      catalogSource.localFilePath ||
      catalogSource.playableUrl ||
      catalogSource.downloadUrl
    ) {
      return;
    }
    void ensurePlayable();
  }, [
    isCatalog,
    catalogSource?.id,
    catalogSource?.localFilePath,
    catalogSource?.playableUrl,
    catalogSource?.downloadUrl,
    ensurePlayable,
  ]);

  // Vault games saved before SWF resolve still need a provider lookup.
  useEffect(() => {
    if (isCatalog || !rawVaultGame) return;
    if (
      rawVaultGame.localFilePath ||
      rawVaultGame.playableUrl ||
      rawVaultGame.downloadUrl
    ) {
      setVaultResolveError(null);
      return;
    }
    if (!rawVaultGame.providerId || !rawVaultGame.providerGameId) {
      setVaultResolveError("No Flash SWF found for this title");
      return;
    }

    let cancelled = false;
    setVaultResolving(true);
    setVaultResolveError(null);
    void resolveCatalogSwf(rawVaultGame)
      .then((resolved) => {
        if (cancelled) return;
        if (
          !resolved.localFilePath &&
          !resolved.playableUrl &&
          !resolved.downloadUrl
        ) {
          setVaultResolveError("No Flash SWF found for this title");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setVaultResolveError("Could not load the game file");
        }
      })
      .finally(() => {
        if (!cancelled) setVaultResolving(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    isCatalog,
    rawVaultGame?.id,
    rawVaultGame?.localFilePath,
    rawVaultGame?.playableUrl,
    rawVaultGame?.downloadUrl,
    rawVaultGame?.providerId,
    rawVaultGame?.providerGameId,
    resolveCatalogSwf,
  ]);

  useEffect(() => {
    if (!gameId || isCatalog) return;

    const timer = window.setTimeout(() => {
      void recordPlay(gameId);
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [gameId, isCatalog, recordPlay]);

  useEffect(() => {
    if (!gameId || isCatalog) {
      setInitialSnapshot(null);
      return;
    }

    let cancelled = false;
    setInitialSnapshot(undefined);

    void (async () => {
      if (activeSlot !== null && !Number.isNaN(activeSlot)) {
        const snapshot = await readGameSaveSlot(gameId, activeSlot);
        if (!cancelled) {
          setInitialSnapshot(snapshot);
        }
        return;
      }

      if (!cancelled) {
        setInitialSnapshot(null);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [gameId, isCatalog, activeSlot]);

  // Flush quick-save on leave without depending on the Ruffle ref (unmount race).
  useEffect(() => {
    if (!gameId || isCatalog) return;
    const id = gameId;
    const url = movieUrl;

    const persist = () => {
      void flushAutosave(id, url);
    };

    const onHide = () => {
      if (document.visibilityState === "hidden") persist();
    };

    window.addEventListener("pagehide", persist);
    document.addEventListener("visibilitychange", onHide);

    return () => {
      window.removeEventListener("pagehide", persist);
      document.removeEventListener("visibilitychange", onHide);
      persist();
      void refreshSaves();
    };
  }, [gameId, isCatalog, movieUrl, refreshSaves]);

  useEffect(() => {
    void isAppFullscreen().then(setImmersive).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!gameId || isCatalog) return;
    if (preferences.default_fullscreen !== "true") return;

    const timer = window.setTimeout(() => {
      void (async () => {
        if (await isAppFullscreen()) {
          setImmersive(true);
          return;
        }
        await setAppFullscreen(true).catch(() => undefined);
        setImmersive(true);
      })();
    }, 300);

    return () => window.clearTimeout(timer);
  }, [gameId, isCatalog, preferences.default_fullscreen]);

  // Leave OS fullscreen when exiting the player route.
  useEffect(() => {
    return () => {
      void setAppFullscreen(false).catch(() => undefined);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (event.key === "Escape") {
        event.preventDefault();
        void (async () => {
          if (await isAppFullscreen()) {
            await setAppFullscreen(false).catch(() => undefined);
            setImmersive(false);
            setRevealChrome(false);
            return;
          }
          if (gameId) {
            navigate(`/game/${gameId}`, { replace: false });
          }
        })();
        return;
      }

      if (event.key.toLowerCase() === "f" && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        void (async () => {
          const next = await toggleAppFullscreen().catch(() => null);
          if (typeof next === "boolean") {
            setImmersive(next);
            if (!next) setRevealChrome(false);
          }
        })();
        return;
      }

      // Quick save without opening the slots UI.
      if (
        event.key.toLowerCase() === "s" &&
        !event.metaKey &&
        !event.ctrlKey &&
        !isCatalog &&
        gameId
      ) {
        event.preventDefault();
        void saveToSlot(0).then((ok) => {
          if (ok) toast.success("Saved");
        });
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navigate, gameId, isCatalog, saveToSlot]);

  if (!game) {
    return (
      <EmptyState
        icon={ArrowLeft}
        title="Game not found"
        description="It may have been removed from your library."
        action={
          <Button size="sm" variant="secondary" asChild>
            <Link to="/">Library</Link>
          </Button>
        }
      />
    );
  }

  // Catalog titles marked unavailable should not enter the player; vault
  // "broken" games get the recovery UI. Don't treat resolving catalog games as broken.
  const isBroken =
    !isCatalog && (game.status === "broken" || game.status === "unavailable");
  const compatibility = getCompatibilityLevel(game);
  const detailsPath = `/game/${game.id}`;
  const playerKey = `${game.id}-${activeSlot ?? "live"}-${playerEpoch}`;
  // Only wait while resolving a missing SWF. Never block when a URL already exists.
  const awaitingSwf =
    (isCatalog ? catalogResolving : vaultResolving) &&
    !game.localFilePath &&
    !game.playableUrl &&
    !game.downloadUrl;
  const resolveError = isCatalog ? catalogResolveError : vaultResolveError;

  const toggleFullscreen = () => {
    void (async () => {
      const next = await toggleAppFullscreen().catch(() => null);
      if (typeof next === "boolean") {
        setImmersive(next);
        if (!next) setRevealChrome(false);
      }
    })();
  };

  const showChrome = !immersive || revealChrome;

  const handleSlotLoaded = (slot: number) => {
    const next = new URLSearchParams(searchParams);
    next.set("slot", String(slot));
    setSearchParams(next, { replace: true });
  };

  const handleNewGame = () => {
    if (!gameId) return;
    clearRuffleSaves(gameId, movieUrl);
    const next = new URLSearchParams(searchParams);
    next.delete("slot");
    setSearchParams(next, { replace: true });
    setInitialSnapshot(null);
    setPlayerEpoch((epoch) => epoch + 1);
  };

  const handleClearAllProgress = async () => {
    if (!gameId) return;
    await clearAllGameSaveSlots(gameId, movieUrl);
    const next = new URLSearchParams(searchParams);
    next.delete("slot");
    setSearchParams(next, { replace: true });
    setInitialSnapshot(null);
    setPlayerEpoch((epoch) => epoch + 1);
    await refreshSaves();
  };

  return (
    <div
      ref={playerShellRef}
      className="relative h-full min-h-0 bg-black"
      onMouseMove={(event) => {
        if (!immersive) return;
        setRevealChrome(event.clientY < 56);
      }}
      onMouseLeave={() => {
        if (immersive) setRevealChrome(false);
      }}
    >
      {/* Stage always fills the player — chrome overlays, never docks. */}
      <div className="absolute inset-0">
        {isBroken ? (
          <div className="flashvault-scanlines flex h-full items-center justify-center px-6 text-center">
            <div className="max-w-sm">
              <p className="text-base font-medium text-destructive">Could not load</p>
              <p className="mt-2 text-sm text-white/55">
                Re-download, import a SWF, or open the source.
              </p>
              <Button size="sm" variant="secondary" className="mt-5" asChild>
                <Link to={detailsPath}>Details</Link>
              </Button>
            </div>
          </div>
        ) : awaitingSwf ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-white/60">
            <Loader2 className="h-8 w-8 animate-spin text-accent" />
            <p className="text-sm">Loading…</p>
          </div>
        ) : resolveError &&
          !game.localFilePath &&
          !game.playableUrl &&
          !game.downloadUrl ? (
          <PlayerErrorRecovery
            game={game}
            errorMessage={resolveError}
            onRetry={() => {
              if (isCatalog) {
                void ensurePlayable();
                return;
              }
              if (!rawVaultGame) return;
              setVaultResolving(true);
              setVaultResolveError(null);
              void resolveCatalogSwf(rawVaultGame)
                .then((resolved) => {
                  if (
                    !resolved.localFilePath &&
                    !resolved.playableUrl &&
                    !resolved.downloadUrl
                  ) {
                    setVaultResolveError("No Flash SWF found for this title");
                  }
                })
                .catch(() => {
                  setVaultResolveError("Could not load the game file");
                })
                .finally(() => setVaultResolving(false));
            }}
          />
        ) : initialSnapshot === undefined ? (
          <div className="flex h-full items-center justify-center text-sm text-white/50">
            Preparing…
          </div>
        ) : (
          <RufflePlayer
            key={playerKey}
            ref={playerRef}
            game={game}
            className="h-full w-full"
            initialSnapshot={initialSnapshot}
            onError={(message) => {
              if (!isCatalog && gameId) {
                void markGameBroken(gameId, `Ruffle: ${message}`);
              }
            }}
          />
        )}
      </div>

      <header
        className={
          showChrome
            ? "absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-3 bg-gradient-to-b from-black/80 to-transparent px-4 py-3 transition-opacity duration-200"
            : "pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-3 px-4 py-3 opacity-0"
        }
      >
        <div className="flex min-w-0 items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            className="shrink-0 text-white/80 hover:bg-white/10 hover:text-white"
            onClick={() => navigate(detailsPath)}
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-white">{game.title}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <CompatibilityBadge level={compatibility} compact />
          {!isCatalog ? (
            <Button
              variant="ghost"
              size="icon"
              className="text-white/80 hover:bg-white/10 hover:text-white"
              onClick={() => void toggleFavorite(game.id)}
              aria-label={game.isFavorite ? "Remove favorite" : "Add favorite"}
            >
              <Heart className={game.isFavorite ? "fill-accent text-accent" : "h-4 w-4"} />
            </Button>
          ) : null}
          <Button
            variant="ghost"
            size="icon"
            className="text-white/80 hover:bg-white/10 hover:text-white"
            onClick={toggleFullscreen}
            aria-label={immersive ? "Exit fullscreen" : "Enter fullscreen"}
          >
            {immersive ? <Minimize2 className="h-4 w-4" /> : <Expand className="h-4 w-4" />}
          </Button>
        </div>
      </header>

      {!isCatalog && !isBroken ? (
        <SaveSlotPanel
          slots={slots}
          activeSlot={activeSlot}
          onSlotLoaded={handleSlotLoaded}
          onSaveSlot={saveToSlot}
          onDeleteSlot={removeSlot}
          onNewGame={handleNewGame}
          onClearAllProgress={handleClearAllProgress}
          hidden={immersive}
        />
      ) : null}

      {immersive && !revealChrome ? (
        <p className="pointer-events-none absolute bottom-3 left-1/2 z-20 -translate-x-1/2 font-mono text-[10px] uppercase tracking-[0.14em] text-white/25">
          Esc exit · move up for controls · S save
        </p>
      ) : null}
    </div>
  );
}
