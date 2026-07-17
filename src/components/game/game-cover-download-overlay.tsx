import { motion, AnimatePresence } from "framer-motion";
import { ProgressRing } from "@/components/ui/progress-ring";
import { cn } from "@/lib/utils";
import {
  getDownloadProgressLabel,
  isActiveDownloadPhase,
  type GameDownloadPhase,
} from "@/lib/game-download";

type GameCoverDownloadOverlayProps = {
  phase: GameDownloadPhase;
  progress: number;
  className?: string;
};

export function GameCoverDownloadOverlay({
  phase,
  progress,
  className,
}: GameCoverDownloadOverlayProps) {
  const visible = isActiveDownloadPhase(phase);
  const ringProgress =
    phase === "preparing" ? 12 : phase === "queued" ? 24 : Math.max(progress, 8);

  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className={cn(
            "absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/62 backdrop-blur-[2px]",
            className,
          )}
        >
          <div className="relative flex h-20 w-20 items-center justify-center">
            <ProgressRing progress={ringProgress} size={80} stroke={4} />
            <span className="absolute font-mono text-sm font-medium text-white">
              {phase === "preparing" || phase === "queued" || progress === 0
                ? "…"
                : `${progress}%`}
            </span>
          </div>
          <p className="mt-4 max-w-[80%] text-center font-mono text-[10px] uppercase tracking-[0.16em] text-white/70">
            {getDownloadProgressLabel(phase, progress)}
          </p>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
