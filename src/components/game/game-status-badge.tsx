import type { GameStatus } from "@/types";
import { cn } from "@/lib/utils";

const statusConfig: Record<
  GameStatus,
  { label: string; tone: string; dot: string }
> = {
  "playable-online": {
    label: "Playable",
    tone: "text-accent-cyan",
    dot: "bg-accent-cyan",
  },
  downloadable: {
    label: "SWF ready",
    tone: "text-accent",
    dot: "bg-accent",
  },
  downloaded: {
    label: "Offline",
    tone: "text-success",
    dot: "bg-success",
  },
  imported: {
    label: "Imported",
    tone: "text-warning",
    dot: "bg-warning",
  },
  broken: {
    label: "Broken",
    tone: "text-destructive",
    dot: "bg-destructive",
  },
  unavailable: {
    label: "Unavailable",
    tone: "text-subtle-foreground",
    dot: "bg-subtle-foreground",
  },
};

export function GameStatusBadge({
  status,
  compact = false,
}: {
  status: GameStatus;
  compact?: boolean;
}) {
  const config = statusConfig[status];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em]",
        config.tone,
        compact && "rounded-sm bg-black/35 px-1.5 py-0.5 backdrop-blur-sm",
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", config.dot)} />
      {config.label}
    </span>
  );
}
