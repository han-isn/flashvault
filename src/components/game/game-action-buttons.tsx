import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import { toast } from "sonner";
import {
  Check,
  ExternalLink,
  Loader2,
  Play,
  Plus,
  RotateCcw,
} from "lucide-react";
import type { Game } from "@/types";
import { Button } from "@/components/ui/button";
import { useGameDownload } from "@/hooks/use-game-download";
import { useGameSaves } from "@/hooks/use-game-saves";
import { prepareCatalogGameForPlay } from "@/hooks/use-catalog-play";
import { errorMessage } from "@/lib/errors";
import { useVaultStore } from "@/stores/vault-store";
import { cn } from "@/lib/utils";

type GameSaveButtonProps = {
  game: Game;
  className?: string;
};

export function GameSaveButton({ game, className }: GameSaveButtonProps) {
  const addToVault = useVaultStore((state) => state.addToVault);
  const games = useVaultStore((state) => state.games);
  const [saving, setSaving] = useState(false);

  const saved = games.some(
    (item) =>
      item.providerGameId === (game.providerGameId ?? game.id) ||
      item.id === game.id,
  );

  if (saved) {
    return (
      <Button variant="secondary" className={className} disabled>
        <Check className="h-4 w-4 text-success" />
        Saved
      </Button>
    );
  }

  return (
    <Button
      variant="secondary"
      className={className}
      disabled={saving}
      onClick={() => {
        setSaving(true);
        void addToVault(game.id)
          .then((result) => {
            if (!result) {
              toast.error("Could not save");
              return;
            }
            toast.success(result.created ? "Saved to library" : "Already in library");
          })
          .catch((error) => {
            toast.error(errorMessage(error, "Could not save"));
          })
          .finally(() => setSaving(false));
      }}
    >
      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
      {saving ? "Saving…" : "Save"}
    </Button>
  );
}

type GamePlayButtonProps = {
  game: Game;
  catalog?: boolean;
  className?: string;
  onNavigate?: (gameId: string) => void;
};

function hasSwfSource(game: Game) {
  return Boolean(game.playableUrl || game.downloadUrl || game.localFilePath);
}

export function GamePlayButton({
  game,
  catalog = false,
  className,
  onNavigate,
}: GamePlayButtonProps) {
  const navigate = useNavigate();
  const resolveCatalogSwf = useVaultStore((state) => state.resolveCatalogSwf);
  const getCatalogGameById = useVaultStore((state) => state.getCatalogGameById);
  const getGameById = useVaultStore((state) => state.getGameById);
  const { playGameId, vaultGame } = useGameDownload(game, { catalog });
  const [loading, setLoading] = useState(false);

  const catalogGame = catalog ? (getCatalogGameById(game.id) ?? game) : game;
  const isUnavailable =
    catalog &&
    catalogGame.status === "unavailable" &&
    !hasSwfSource(catalogGame) &&
    !vaultGame?.localFilePath &&
    !hasSwfSource(vaultGame ?? game);

  const goToPlayer = (target: Game, asCatalog: boolean) => {
    const path = asCatalog
      ? `/player/${target.id}?catalog=1`
      : `/player/${target.id}`;
    if (onNavigate) {
      onNavigate(target.id);
      return;
    }
    navigate(path, asCatalog ? { state: { catalogGame: target } } : undefined);
  };

  const handlePlay = () => {
    setLoading(true);
    void (async () => {
      try {
        const freshVault =
          vaultGame ??
          getGameById(game.id) ??
          (game.providerGameId
            ? useVaultStore
                .getState()
                .games.find((item) => item.providerGameId === game.providerGameId)
            : undefined);
        const freshCatalog = getCatalogGameById(game.id) ?? catalogGame;
        let target = freshVault ?? freshCatalog ?? game;

        if (!hasSwfSource(target) && target.providerId && target.providerGameId) {
          target =
            (await prepareCatalogGameForPlay(target, resolveCatalogSwf)) ??
            target;
        } else if (catalog && !hasSwfSource(target)) {
          target =
            (await prepareCatalogGameForPlay(freshCatalog, resolveCatalogSwf)) ??
            target;
        }

        if (!hasSwfSource(target)) {
          toast.error("No Flash file for this title", {
            description: target.sourceUrl
              ? "Open the source page instead."
              : "Try another title.",
          });
          return;
        }

        const playAsCatalog = catalog && !freshVault;

        if (freshVault && hasSwfSource(target)) {
          const patched: Game = {
            ...freshVault,
            playableUrl: target.playableUrl ?? freshVault.playableUrl,
            downloadUrl: target.downloadUrl ?? freshVault.downloadUrl,
            localFilePath: target.localFilePath ?? freshVault.localFilePath,
            isDownloaded: Boolean(
              target.localFilePath ?? freshVault.localFilePath,
            ),
            updatedAt: new Date().toISOString(),
          };
          useVaultStore.setState((state) => ({
            games: state.games.map((item) =>
              item.id === patched.id ? patched : item,
            ),
          }));
          goToPlayer(patched, false);
          return;
        }

        goToPlayer(
          {
            ...target,
            id: freshVault?.id ?? playGameId ?? target.id,
          },
          playAsCatalog,
        );
      } catch (error) {
        toast.error(errorMessage(error, "Could not start"));
      } finally {
        setLoading(false);
      }
    })();
  };

  if (catalog && isUnavailable) {
    return (
      <div className={cn("flex flex-wrap gap-2", className)}>
        {catalogGame.sourceUrl ? (
          <Button asChild>
            <a href={catalogGame.sourceUrl} target="_blank" rel="noreferrer">
              <ExternalLink className="h-4 w-4" />
              Source
            </a>
          </Button>
        ) : (
          <Button disabled>Unavailable</Button>
        )}
      </div>
    );
  }

  return (
    <Button className={className} disabled={loading} onClick={handlePlay}>
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Play className="h-4 w-4 fill-current pl-0.5" />
      )}
      {loading ? "Loading…" : "Play"}
    </Button>
  );
}

type GameResumeButtonProps = {
  game: Game;
  className?: string;
};

export function GameResumeButton({ game, className }: GameResumeButtonProps) {
  const { latestSlot, hasSaves, loading } = useGameSaves(game.id);

  if (loading || !hasSaves) {
    return null;
  }

  const target = latestSlot
    ? `/player/${game.id}?slot=${latestSlot.slot}`
    : `/player/${game.id}`;

  return (
    <Button variant="secondary" className={className} asChild>
      <Link to={target}>
        <RotateCcw className="h-4 w-4" />
        Resume
      </Link>
    </Button>
  );
}

type GameSourceLinkProps = {
  href: string;
  className?: string;
};

export function GameSourceLink({ href, className }: GameSourceLinkProps) {
  return (
    <Button variant="ghost" className={className} asChild>
      <a href={href} target="_blank" rel="noreferrer">
        <ExternalLink className="h-4 w-4" />
        Source
      </a>
    </Button>
  );
}

export function gameActionRowClassName(className?: string) {
  return cn("flex flex-wrap items-center gap-2", className);
}
