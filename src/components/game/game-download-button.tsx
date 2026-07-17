import { Download, HardDrive, Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProgressRing } from "@/components/ui/progress-ring";
import { cn } from "@/lib/utils";
import {
  getDownloadProgressLabel,
  isActiveDownloadPhase,
} from "@/lib/game-download";
import { useGameDownload } from "@/hooks/use-game-download";
import type { Game } from "@/types";

type GameDownloadButtonProps = {
  game: Game;
  catalog?: boolean;
  className?: string;
  size?: "default" | "sm" | "lg";
  showProgressRing?: boolean;
};

export function GameDownloadButton({
  game,
  catalog = false,
  className,
  size = "default",
  showProgressRing = true,
}: GameDownloadButtonProps) {
  const { phase, progress, canDownload, startDownload, retry } =
    useGameDownload(game, { catalog });

  if (!canDownload && phase === "idle") return null;

  // Offline is a status, not a second Play button.
  if (phase === "offline" || phase === "completed") {
    return (
      <Button variant="ghost" className={className} size={size} disabled>
        <HardDrive className="h-4 w-4 text-success" />
        Offline
      </Button>
    );
  }

  if (phase === "failed") {
    return (
      <Button
        variant="destructive"
        className={className}
        size={size}
        onClick={() => void retry()}
      >
        <RotateCcw className="h-4 w-4" />
        Retry
      </Button>
    );
  }

  const active = isActiveDownloadPhase(phase);
  const label = getDownloadProgressLabel(phase, progress);

  return (
    <Button
      variant="ghost"
      className={cn("min-w-0", className)}
      size={size}
      disabled={active}
      onClick={() => void startDownload()}
    >
      {active ? (
        showProgressRing ? (
          <span className="relative flex h-4 w-4 items-center justify-center">
            <ProgressRing progress={phase === "preparing" ? 18 : progress} size={18} stroke={2} />
          </span>
        ) : (
          <Loader2 className="h-4 w-4 animate-spin" />
        )
      ) : (
        <Download className="h-4 w-4" />
      )}
      <span className="truncate tabular-nums">{label}</span>
    </Button>
  );
}
