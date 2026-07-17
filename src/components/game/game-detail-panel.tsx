import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Heart, ImageIcon } from "lucide-react";
import { open } from "@tauri-apps/plugin-dialog";
import { toast } from "sonner";
import type { Game } from "@/types";
import { Button } from "@/components/ui/button";
import { GameMetadataEditor } from "@/components/game/game-metadata-editor";
import { SimilarGames } from "@/components/game/similar-games";
import { platform } from "@/lib/platform";
import { GameCover } from "@/components/game/game-cover";
import { GameCoverDownloadOverlay } from "@/components/game/game-cover-download-overlay";
import { CompatibilityBadge } from "@/components/game/compatibility-badge";
import { getCompatibilityLevel } from "@/lib/game-compatibility";
import { GameDownloadButton } from "@/components/game/game-download-button";
import {
  GamePlayButton,
  GameResumeButton,
  GameSaveButton,
  GameSourceLink,
  gameActionRowClassName,
} from "@/components/game/game-action-buttons";
import { AddToCollectionMenu, DeleteGameButton } from "@/components/game/collection-actions";
import { useGameDownload } from "@/hooks/use-game-download";
import { useGameSaves } from "@/hooks/use-game-saves";
import { useVaultStore } from "@/stores/vault-store";
import { formatRelativeTime } from "@/lib/utils";

type GameDetailPanelProps = {
  game: Game;
  catalogOnly?: boolean;
};

export function GameDetailPanel({ game, catalogOnly = false }: GameDetailPanelProps) {
  const toggleFavorite = useVaultStore((state) => state.toggleFavorite);
  const updateGameCover = useVaultStore((state) => state.updateGameCover);
  const getProviderName = useVaultStore((state) => state.getProviderName);
  const { phase, progress } = useGameDownload(game, { catalog: catalogOnly });
  const { slots, hasSaves } = useGameSaves(game.id);
  const compatibility = getCompatibilityLevel(game);
  const description =
    game.description && game.description.length > 220
      ? `${game.description.slice(0, 217).trimEnd()}…`
      : game.description;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", duration: 0.3, bounce: 0 }}
      className="space-y-6"
    >
      <Link
        to={catalogOnly ? "/discover" : "/"}
        className="inline-flex min-h-10 items-center gap-2 text-[13px] text-subtle-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {catalogOnly ? "Discover" : "Library"}
      </Link>

      <div className="grid gap-8 xl:grid-cols-[280px_1fr]">
        <div className="relative overflow-hidden rounded-2xl">
          <GameCover game={game} className="aspect-[3/4] w-full" featured prominent />
          <GameCoverDownloadOverlay phase={phase} progress={progress} />
          {platform.isDesktop && !catalogOnly ? (
            <Button
              size="sm"
              variant="secondary"
              className="absolute bottom-3 right-3"
              onClick={() => {
                void (async () => {
                  const selected = await open({
                    multiple: false,
                    filters: [
                      { name: "Images", extensions: ["png", "jpg", "jpeg", "webp"] },
                    ],
                  });
                  if (!selected || Array.isArray(selected)) return;
                  await updateGameCover(game.id, selected);
                  toast.success("Cover updated");
                })();
              }}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              Cover
            </Button>
          ) : null}
        </div>

        <div className="space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 space-y-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-subtle-foreground">
                {getProviderName(game.providerId)}
                {game.isDownloaded ? " · Offline" : ""}
              </p>
              <h1 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
                {game.title}
              </h1>
              {description ? (
                <p className="max-w-xl text-pretty text-[15px] leading-relaxed text-muted-foreground">
                  {description}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <CompatibilityBadge level={compatibility} />
              </div>
            </div>
            {!catalogOnly ? (
              <Button
                variant="ghost"
                size="icon"
                className="h-10 w-10 shrink-0"
                onClick={() => {
                  void toggleFavorite(game.id).then((added) => {
                    toast(added ? "Favorited" : "Unfavorited");
                  });
                }}
                aria-label="Toggle favorite"
              >
                <Heart
                  className={game.isFavorite ? "fill-accent text-accent" : undefined}
                />
              </Button>
            ) : null}
          </div>

          <div className={gameActionRowClassName()}>
            {!catalogOnly ? <GameResumeButton game={game} /> : null}
            <GamePlayButton game={game} catalog={catalogOnly} />
            {catalogOnly ? <GameSaveButton game={game} /> : null}
            {game.downloadUrl || catalogOnly ? (
              <GameDownloadButton game={game} catalog={catalogOnly} />
            ) : null}
            {game.sourceUrl ? <GameSourceLink href={game.sourceUrl} /> : null}
          </div>

          {!catalogOnly ? (
            <div className="flex flex-wrap items-center gap-2">
              <AddToCollectionMenu gameId={game.id} />
              <DeleteGameButton gameId={game.id} title={game.title} />
            </div>
          ) : null}

          {!catalogOnly ? <GameMetadataEditor game={game} /> : null}

          {hasSaves ? (
            <div className="space-y-2">
              <p className="text-[12px] text-subtle-foreground">Saves</p>
              <div className="flex flex-wrap gap-2">
                {slots.map((slot) => (
                  <Link
                    key={slot.slot}
                    to={`/player/${game.id}?slot=${slot.slot}`}
                    className="min-h-10 rounded-lg bg-white/[0.04] px-3 py-2 text-sm transition-colors hover:bg-white/[0.08]"
                  >
                    <span className="font-medium">{slot.label}</span>
                    <span className="ml-2 tabular-nums text-subtle-foreground">
                      {formatRelativeTime(slot.savedAt)}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}

          {game.tags.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {game.tags.slice(0, 8).map((tag) => (
                <span
                  key={tag}
                  className="rounded-md bg-white/[0.04] px-2 py-1 text-[11px] text-subtle-foreground"
                >
                  {tag}
                </span>
              ))}
            </div>
          ) : null}

          <SimilarGames game={game} />
        </div>
      </div>
    </motion.div>
  );
}
