import { Link, useNavigate } from "react-router-dom";
import { Check, Download, HardDrive, Heart, Loader2, Play } from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";
import type { Game } from "@/types";
import { cn } from "@/lib/utils";
import { GameCover } from "@/components/game/game-cover";
import { GameCoverDownloadOverlay } from "@/components/game/game-cover-download-overlay";
import { GameStatusBadge } from "@/components/game/game-status-badge";
import { CompatibilityBadge } from "@/components/game/compatibility-badge";
import { GameCardCollectionMenu } from "@/components/game/collection-actions";
import { getCompatibilityLevel } from "@/lib/game-compatibility";
import { resolveCoverUrl } from "@/lib/vault-assets";
import { useGameDownload } from "@/hooks/use-game-download";
import { prepareCatalogGameForPlay } from "@/hooks/use-catalog-play";
import { isActiveDownloadPhase } from "@/lib/game-download";
import { useVaultStore } from "@/stores/vault-store";
import { gameLibraryKey } from "@/lib/merge-games";

type GameCardProps = {
  game: Game;
  className?: string;
  variant?: "grid" | "rail" | "featured";
  index?: number;
  surface?: "library" | "discover";
};

export function GameCard({
  game,
  className,
  variant = "grid",
  index: _index = 0,
  surface = "library",
}: GameCardProps) {
  const isFeatured = variant === "featured";
  const isRail = variant === "rail";
  const isDiscover = surface === "discover";

  const toggleFavorite = useVaultStore((state) => state.toggleFavorite);
  const addToVault = useVaultStore((state) => state.addToVault);
  const resolveCatalogSwf = useVaultStore((state) => state.resolveCatalogSwf);
  const games = useVaultStore((state) => state.games);
  const getProviderName = useVaultStore((state) => state.getProviderName);
  const navigate = useNavigate();
  const [quickPlaying, setQuickPlaying] = useState(false);

  const inLibrary = games.some(
    (item) =>
      item.id === game.id || gameLibraryKey(item) === gameLibraryKey(game),
  );

  const { phase, progress, startDownload, vaultGame } = useGameDownload(game, {
    catalog: isDiscover && !inLibrary,
  });
  const downloading = isActiveDownloadPhase(phase);
  const hasCover = Boolean(resolveCoverUrl(game));
  const compatibility = getCompatibilityLevel(game);

  const handleQuickPlay = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (quickPlaying) return;

    setQuickPlaying(true);
    void (async () => {
      try {
        const seed = vaultGame ?? game;
        const hasSource = Boolean(
          seed.localFilePath || seed.playableUrl || seed.downloadUrl,
        );

        // Library titles with a known SWF can go straight to the player.
        if (!isDiscover && hasSource) {
          navigate(`/player/${seed.id}`);
          return;
        }

        const target =
          (await prepareCatalogGameForPlay(seed, resolveCatalogSwf)) ?? seed;
        if (target.localFilePath || target.playableUrl || target.downloadUrl) {
          // Prefer vault player once saved — catalog list can wipe URLs on refresh.
          const asCatalog = isDiscover && !inLibrary && !vaultGame;
          const playId = vaultGame?.id ?? target.id;
          navigate(`/player/${playId}${asCatalog ? "?catalog=1" : ""}`, {
            state: asCatalog ? { catalogGame: target } : undefined,
          });
          return;
        }

        if (game.sourceUrl) {
          window.open(game.sourceUrl, "_blank", "noopener,noreferrer");
          return;
        }

        toast.error("No Flash SWF found for this title", {
          description: "Try another source or open the title page.",
        });
      } finally {
        setQuickPlaying(false);
      }
    })();
  };

  return (
    <article
      className={cn(
        "flashvault-card-lift group relative shrink-0 overflow-hidden rounded-xl border border-border-subtle bg-card",
        isFeatured
          ? "col-span-2 row-span-2 min-h-[320px]"
          : isRail
            ? "w-[168px]"
            : "w-full",
        "focus-within:ring-1 focus-within:ring-border-strong",
        className,
      )}
    >
      <Link
        to={`/game/${game.id}`}
        className="block h-full"
        aria-label={`${game.title} — ${getProviderName(game.providerId)}`}
      >
        <div
          className={cn(
            "relative overflow-hidden",
            isFeatured ? "min-h-[320px]" : "aspect-[3/4]",
          )}
        >
          <GameCover game={game} className="h-full w-full" featured={isFeatured} />
          <div className="flashvault-cover-scrim pointer-events-none absolute inset-0" />
          <GameCoverDownloadOverlay phase={phase} progress={progress} />

          <div className="absolute inset-x-0 bottom-0 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {isDiscover ? (
                  <GameStatusBadge status={game.status} compact />
                ) : (
                  <CompatibilityBadge level={compatibility} compact />
                )}
                {game.isDownloaded || vaultGame?.isDownloaded ? (
                  <span className="inline-flex items-center gap-1 rounded-md bg-black/45 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-white/70 backdrop-blur-sm">
                    <HardDrive className="h-3 w-3" />
                    Offline
                  </span>
                ) : null}
              </div>
              {!isDiscover ? (
                <button
                  type="button"
                  onClick={(event) => {
                    event.preventDefault();
                    void toggleFavorite(game.id).then((added) => {
                      toast(added ? "Added to favorites" : "Removed from favorites", {
                        description: game.title,
                      });
                    });
                  }}
                  className="rounded-md p-1 text-white/50 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-border-strong"
                  aria-label={game.isFavorite ? "Remove favorite" : "Add favorite"}
                >
                  <Heart
                    className={cn(
                      "h-3.5 w-3.5 transition",
                      game.isFavorite && "fill-accent text-accent",
                    )}
                  />
                </button>
              ) : null}
            </div>
            <h3
              className={cn(
                "line-clamp-2 font-medium leading-snug tracking-tight text-white",
                isFeatured ? "text-lg" : "text-sm",
                hasCover && "drop-shadow-sm",
              )}
            >
              {game.title}
            </h3>
            <p className="mt-1 text-[11px] text-white/55">
              {getProviderName(game.providerId)}
            </p>
          </div>

          <div className="absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
            <button
              type="button"
              disabled={quickPlaying || downloading}
              onClick={handleQuickPlay}
              className="flex h-11 w-11 scale-90 items-center justify-center rounded-full bg-accent text-accent-deep shadow-[0_8px_24px_-6px_rgb(255_179_71_/_0.7)] transition-transform duration-200 hover:scale-105 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 group-hover:scale-100 disabled:opacity-80"
              aria-label={`Play ${game.title}`}
            >
              {quickPlaying ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4 fill-current pl-0.5" />
              )}
            </button>
          </div>
        </div>
      </Link>

      {!isRail ? (
        <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
          {isDiscover && !inLibrary ? (
            <button
              type="button"
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                void addToVault(game.id).then((result) => {
                  if (!result) return;
                  toast.success(result.created ? "Saved" : "Already saved", {
                    description: game.title,
                  });
                });
              }}
              className="flashvault-overlay-btn min-h-7 min-w-10 px-2.5 py-1 text-[11px] active:scale-[0.96]"
            >
              Save
            </button>
          ) : null}
          {!isDiscover ? <GameCardCollectionMenu gameId={game.id} /> : null}
          {game.downloadUrl || isDiscover ? (
            <button
              type="button"
              disabled={downloading}
              onClick={(event) => {
                event.stopPropagation();
                void startDownload();
              }}
              className={cn(
                "flashvault-overlay-btn h-8 w-8 active:scale-[0.96]",
                downloading && "opacity-80",
              )}
              aria-label="Keep offline"
            >
              {downloading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : game.isDownloaded || vaultGame?.isDownloaded ? (
                <Check className="h-3.5 w-3.5 text-success" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
            </button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
