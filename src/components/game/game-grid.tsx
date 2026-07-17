import type { Game } from "@/types";
import { GameCard } from "@/components/game/game-card";
import { VirtualizedGameGrid } from "@/components/game/virtualized-game-grid";
import { cn } from "@/lib/utils";

type GameGridProps = {
  games: Game[];
  className?: string;
  empty?: React.ReactNode;
  variant?: "grid" | "rail";
  surface?: "library" | "discover";
};

export function GameGrid({
  games,
  className,
  empty,
  variant = "grid",
  surface = "library",
}: GameGridProps) {
  if (games.length === 0) {
    return <>{empty}</>;
  }

  if (variant === "rail") {
    return (
      <div className={cn("scrollbar-none flex gap-3 overflow-x-auto pb-1", className)}>
        {games.map((game, index) => (
          <GameCard
            key={game.id}
            game={game}
            variant="rail"
            index={index}
            surface={surface}
          />
        ))}
      </div>
    );
  }

  return (
    <VirtualizedGameGrid
      games={games}
      className={className}
      empty={empty}
      surface={surface}
    />
  );
}
