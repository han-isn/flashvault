import { useCallback, useEffect, useRef, useState } from "react";
import type { Game } from "@/types";
import { GameCard } from "@/components/game/game-card";
import { cn } from "@/lib/utils";

const ROW_HEIGHT = 280;
const OVERSCAN = 2;

type VirtualizedGameGridProps = {
  games: Game[];
  className?: string;
  empty?: React.ReactNode;
  threshold?: number;
  surface?: "library" | "discover";
};

export function VirtualizedGameGrid({
  games,
  className,
  empty,
  threshold = 80,
  surface = "library",
}: VirtualizedGameGridProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(600);

  const useVirtual = games.length >= threshold;
  const columns = 5;
  const rowCount = Math.ceil(games.length / columns);

  const onScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    setScrollTop(el.scrollTop);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setViewportHeight(el.clientHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  if (games.length === 0) {
    return <>{empty}</>;
  }

  if (!useVirtual) {
    return (
      <div
        className={cn(
          "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6",
          className,
        )}
      >
        {games.map((game, index) => (
          <GameCard key={game.id} game={game} index={index} surface={surface} />
        ))}
      </div>
    );
  }

  const startRow = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const endRow = Math.min(
    rowCount,
    Math.ceil((scrollTop + viewportHeight) / ROW_HEIGHT) + OVERSCAN,
  );
  const totalHeight = rowCount * ROW_HEIGHT;
  const visibleGames = games.slice(startRow * columns, endRow * columns);

  return (
    <div
      ref={containerRef}
      onScroll={onScroll}
      className={cn("relative overflow-y-auto", className)}
      style={{ maxHeight: "calc(100vh - 220px)" }}
    >
      <div style={{ height: totalHeight, position: "relative" }}>
        <div
          className="absolute inset-x-0 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6"
          style={{ transform: `translateY(${startRow * ROW_HEIGHT}px)` }}
        >
          {visibleGames.map((game, index) => (
            <GameCard
              key={game.id}
              game={game}
              index={startRow * columns + index}
              surface={surface}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
