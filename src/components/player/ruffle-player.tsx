import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { Game } from "@/types";
import { resolvePlayableUrl, resolveSwfLoadBase } from "@/lib/vault-assets";
import { loadRuffle } from "@/lib/ruffle-loader";
import {
  clearRuffleSaves,
  collectRuffleSaves,
  createSnapshot,
  restoreRuffleSaves,
  writeGameSaveSlot,
  AUTOSAVE_SLOT,
  type GameSaveSnapshot,
} from "@/lib/game-saves";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";
import { PlayerErrorRecovery } from "@/components/player/player-error-recovery";

type RuffleLoadOptions = {
  url: string;
  base?: string;
  allowScriptAccess: boolean;
};

type RuffleElement = HTMLElement & {
  load: (options: RuffleLoadOptions) => Promise<void>;
  reload: () => Promise<void>;
  remove?: () => void;
};

export type RufflePlayerHandle = {
  reload: () => Promise<void>;
  snapshotSaves: () => Record<string, string>;
  restoreSaves: (entries: Record<string, string>) => Promise<void>;
  hasLiveSaves: () => boolean;
  autosaveSession: () => Promise<boolean>;
};

type RufflePlayerProps = {
  game: Game;
  className?: string;
  initialSnapshot?: GameSaveSnapshot | null;
  onReady?: () => void;
  onError?: (message: string) => void;
};

function snapshotKey(snapshot: GameSaveSnapshot | null | undefined) {
  if (snapshot === undefined) return "pending";
  if (snapshot === null) return "none";
  return `${snapshot.slot}:${snapshot.savedAt}`;
}

function syncPlayerSize(container: HTMLElement, player: RuffleElement) {
  const { width, height } = container.getBoundingClientRect();
  if (width < 1 || height < 1) return;

  const w = Math.floor(width);
  const h = Math.floor(height);
  player.style.display = "block";
  player.style.width = `${w}px`;
  player.style.height = `${h}px`;
}

function clearMount(mount: HTMLElement) {
  // Never use innerHTML here — React may also own sibling UI, and wiping
  // custom elements mid-load throws NotFoundError in WebKit.
  while (mount.firstChild) {
    mount.removeChild(mount.firstChild);
  }
}

function friendlyLoadError(error: unknown) {
  if (!(error instanceof Error)) return "Could not load this SWF";
  const message = error.message || error.name;
  if (
    error.name === "NotFoundError" ||
    /object can not be found/i.test(message)
  ) {
    return "Player failed to mount. Retry play.";
  }
  return message;
}

export const RufflePlayer = forwardRef<RufflePlayerHandle, RufflePlayerProps>(
  function RufflePlayer(
    { game, className, initialSnapshot, onReady, onError },
    ref,
  ) {
    const shellRef = useRef<HTMLDivElement>(null);
    const mountRef = useRef<HTMLDivElement>(null);
    const playerRef = useRef<RuffleElement | null>(null);
    const onReadyRef = useRef(onReady);
    const onErrorRef = useRef(onError);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [retryKey, setRetryKey] = useState(0);

    const remoteSwf = game.playableUrl ?? game.downloadUrl;
    // Prefer local cache — many Flashpoint launch hosts are dead/parked HTML.
    const swfUrl = resolvePlayableUrl(game.localFilePath, remoteSwf);
    const saveBase = resolveSwfLoadBase(game.localFilePath, game.id, remoteSwf);
    const saveSnapshotKey = snapshotKey(initialSnapshot);
    const initialSnapshotRef = useRef(initialSnapshot);
    initialSnapshotRef.current = initialSnapshot;

    useEffect(() => {
      onReadyRef.current = onReady;
      onErrorRef.current = onError;
    }, [onReady, onError]);

    useImperativeHandle(
      ref,
      () => ({
        reload: async () => {
          if (!playerRef.current) return;
          await playerRef.current.reload();
        },
        snapshotSaves: () => collectRuffleSaves(game.id, swfUrl),
        restoreSaves: async (entries) => {
          clearRuffleSaves(game.id, swfUrl);
          restoreRuffleSaves(entries, {
            toMovieUrl: swfUrl ?? undefined,
          });
          if (playerRef.current) {
            await playerRef.current.reload();
          }
        },
        hasLiveSaves: () =>
          Object.keys(collectRuffleSaves(game.id, swfUrl)).length > 0,
        autosaveSession: async () => {
          const snapshot = createSnapshot(game.id, AUTOSAVE_SLOT, {
            movieUrl: swfUrl,
          });
          if (Object.keys(snapshot.entries).length === 0) return false;
          await writeGameSaveSlot(game.id, snapshot);
          return true;
        },
      }),
      [game.id, swfUrl],
    );

    useEffect(() => {
      const mount = mountRef.current;
      if (!mount || !swfUrl) return;

      let cancelled = false;
      let resizeObserver: ResizeObserver | undefined;
      let player: RuffleElement | null = null;
      let panicHandler: ((event: Event) => void) | null = null;

      setLoadError(null);
      setLoading(true);

      const fail = (message: string) => {
        if (cancelled) return;
        setLoadError(message);
        setLoading(false);
        onErrorRef.current?.(message);
      };

      const mountPlayer = async () => {
        try {
          const snapshot = initialSnapshotRef.current;
          if (snapshot) {
            clearRuffleSaves(game.id, swfUrl);
            restoreRuffleSaves(snapshot.entries, {
              fromMovieUrl: snapshot.movieUrl,
              toMovieUrl: swfUrl ?? undefined,
            });
          }

          await loadRuffle();
          if (cancelled || !mountRef.current) return;

          clearMount(mount);
          const ruffle = window.RufflePlayer?.newest?.();
          if (!ruffle) {
            throw new Error("Ruffle failed to initialize");
          }

          player = ruffle.createPlayer() as RuffleElement;
          playerRef.current = player;
          mount.appendChild(player);

          panicHandler = (event: Event) => {
            const detail = (event as CustomEvent<{ message?: string }>).detail;
            fail(detail?.message ?? "Ruffle could not run this SWF");
          };
          player.addEventListener("panic", panicHandler);

          const applySize = () => {
            if (cancelled || !player || !mountRef.current) return;
            syncPlayerSize(mountRef.current, player);
          };

          applySize();
          resizeObserver = new ResizeObserver(applySize);
          resizeObserver.observe(mount);

          const loadOptions: RuffleLoadOptions = {
            url: swfUrl,
            allowScriptAccess: true,
          };
          // Only set base when we have a real remote directory — a bogus
          // flashvault.local base breaks relative asset resolution.
          if (saveBase && !saveBase.includes("flashvault.local")) {
            loadOptions.base = saveBase;
          }

          await player.load(loadOptions);

          if (!cancelled) {
            requestAnimationFrame(applySize);
            window.setTimeout(applySize, 100);
            window.setTimeout(applySize, 400);
            setLoading(false);
            onReadyRef.current?.();
          }
        } catch (error) {
          fail(friendlyLoadError(error));
        }
      };

      void mountPlayer();

      return () => {
        cancelled = true;
        resizeObserver?.disconnect();
        if (player && panicHandler) {
          player.removeEventListener("panic", panicHandler);
        }
        try {
          player?.remove?.();
        } catch {
          /* ignore disconnect races */
        }
        if (mountRef.current) {
          clearMount(mountRef.current);
        }
        playerRef.current = null;
        player = null;
      };
    }, [swfUrl, game.id, saveBase, saveSnapshotKey, retryKey]);

    if (!swfUrl) {
      return (
        <div className={className}>
          <div className="flex h-full min-h-[420px] items-center justify-center text-sm text-muted-foreground">
            No playable SWF source for this game yet.
          </div>
        </div>
      );
    }

    if (loadError) {
      return (
        <div className={className}>
          <PlayerErrorRecovery
            game={game}
            errorMessage={loadError}
            onRetry={() => {
              setLoadError(null);
              setLoading(true);
              setRetryKey((value) => value + 1);
            }}
          />
        </div>
      );
    }

    return (
      <div
        ref={shellRef}
        className={cn(
          "relative isolate h-full w-full overflow-hidden bg-black",
          className,
        )}
      >
        {/* Dedicated mount — React never puts children here. */}
        <div ref={mountRef} className="absolute inset-0" />
        {loading ? (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black/80">
            <Loader2 className="h-8 w-8 animate-spin text-accent" />
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-subtle-foreground">
              Loading game…
            </p>
          </div>
        ) : null}
      </div>
    );
  },
);
