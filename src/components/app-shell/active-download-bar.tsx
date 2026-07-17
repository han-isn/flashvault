import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ProgressRing } from "@/components/ui/progress-ring";
import { useVaultStore } from "@/stores/vault-store";
import { getDownloadProgressLabel } from "@/lib/game-download";

export function ActiveDownloadBar() {
  const downloads = useVaultStore((state) => state.downloads);
  const games = useVaultStore((state) => state.games);

  const active = downloads.find(
    (item) => item.status === "downloading" || item.status === "queued",
  );

  if (!active) return null;

  const game = games.find((item) => item.id === active.gameId);
  const title = game?.title ?? active.title;
  const label = getDownloadProgressLabel(
    active.status === "queued" ? "queued" : "downloading",
    active.progress,
  );

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 24, opacity: 0 }}
        className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4"
      >
        <Link
          to="/downloads"
          className="pointer-events-auto flex w-full max-w-xl items-center gap-3 rounded-lg border border-border-strong bg-elevated px-4 py-3 shadow-[0_12px_40px_rgb(0_0_0/0.4)] transition-colors hover:bg-panel"
        >
          <ProgressRing
            progress={active.status === "queued" ? 16 : active.progress}
            size={36}
            stroke={3}
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{title}</p>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-subtle-foreground">
              {label}
            </p>
          </div>
          <span className="text-[11px] text-subtle-foreground">Downloads</span>
        </Link>
      </motion.div>
    </AnimatePresence>
  );
}
