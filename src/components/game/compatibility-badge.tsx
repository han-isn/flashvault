import type { CompatibilityLevel } from "@/lib/game-compatibility";
import { getCompatibilityLabel } from "@/lib/game-compatibility";
import { cn } from "@/lib/utils";

const tone: Record<CompatibilityLevel, string> = {
  verified: "text-success",
  likely: "text-foreground/70",
  online: "text-accent-cyan",
  unknown: "text-subtle-foreground",
  broken: "text-destructive",
};

const dot: Record<CompatibilityLevel, string> = {
  verified: "bg-success",
  likely: "bg-foreground/50",
  online: "bg-accent-cyan",
  unknown: "bg-subtle-foreground",
  broken: "bg-destructive",
};

export function CompatibilityBadge({
  level,
  compact = false,
}: {
  level: CompatibilityLevel;
  compact?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em]",
        tone[level],
        compact && "rounded-sm bg-black/35 px-1.5 py-0.5 backdrop-blur-sm",
      )}
      title={getCompatibilityLabel(level)}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", dot[level])} />
      {getCompatibilityLabel(level)}
    </span>
  );
}
