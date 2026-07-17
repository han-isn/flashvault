import { useState } from "react";
import type { Game } from "@/types";
import { cn } from "@/lib/utils";
import { getGameCoverStyle, getGameInitials } from "@/lib/game-art";
import { resolveCoverUrl } from "@/lib/vault-assets";

type GameCoverProps = {
  game: Pick<Game, "id" | "title" | "categories" | "coverUrl" | "localCoverPath" | "providerId">;
  className?: string;
  featured?: boolean;
  prominent?: boolean;
};

function fallbackCoverUrl(game: Pick<Game, "providerId" | "coverUrl">, failedSrc: string | null) {
  const current = game.coverUrl;
  if (!current || !failedSrc) return null;
  // Flashpoint logos occasionally 404 — fall back to the screenshot tile.
  if (
    game.providerId === "flashpoint-archive" &&
    current.includes("/images/Logos/")
  ) {
    return current.replace("/images/Logos/", "/images/Screenshots/");
  }
  return null;
}

export function GameCover({
  game,
  className,
  featured = false,
  prominent = false,
}: GameCoverProps) {
  const style = getGameCoverStyle(game);
  const initials = getGameInitials(game.title);
  const initialSrc = resolveCoverUrl(game);
  const [src, setSrc] = useState<string | null>(initialSrc);
  const [failed, setFailed] = useState(false);

  // Reset when the game/cover changes.
  const coverKey = `${game.id}:${initialSrc ?? ""}`;
  const [seenKey, setSeenKey] = useState(coverKey);
  if (coverKey !== seenKey) {
    setSeenKey(coverKey);
    setSrc(initialSrc);
    setFailed(false);
  }

  const hasCover = Boolean(src) && !failed;

  return (
    <div
      className={cn("flashvault-media relative overflow-hidden bg-panel", className)}
      style={style}
    >
      {src && !failed ? (
        <img
          src={src}
          alt=""
          className={cn(
            "absolute inset-0 h-full w-full transition duration-500",
            "object-cover",
            prominent ? "opacity-100" : "opacity-90",
          )}
          loading="lazy"
          onError={() => {
            const next = fallbackCoverUrl(game, src);
            if (next && next !== src) {
              setSrc(next);
              return;
            }
            setFailed(true);
          }}
        />
      ) : null}

      <div
        className={cn(
          "absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-black/20",
          prominent && "from-black/50 via-transparent to-transparent",
          !hasCover && "from-black/80 via-black/30 to-black/40",
        )}
      />

      {!prominent ? (
        <>
          <div
            className={cn(
              "absolute left-3 top-3 font-mono text-[10px] uppercase tracking-[0.18em] text-white/50",
              featured && "left-5 top-5 text-[11px]",
            )}
          >
            {game.categories[0] ?? "Archive"}
          </div>

          {!hasCover ? (
            <div
              className={cn(
                "absolute bottom-3 left-3 font-mono text-3xl font-medium tracking-tight text-white/15",
                featured && "bottom-5 left-5 text-5xl",
              )}
            >
              {initials}
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
