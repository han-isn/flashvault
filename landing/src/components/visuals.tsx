import { motion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { AppleIcon, GitHubIcon } from "@/components/brand-icons";
import { PRIMARY_DOWNLOAD } from "@/lib/releases";
import { GITHUB_URL } from "@/lib/site";
import { cn } from "@/lib/utils";

export function ScrollHint() {
  return (
    <motion.a
      href="#how"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 1.05, duration: 0.45 }}
      className="absolute bottom-7 left-1/2 z-10 -translate-x-1/2 text-paper/30 transition-colors hover:text-paper/55"
      aria-label="Scroll to how it works"
    >
      <ChevronDown className="h-5 w-5 animate-bounce" />
    </motion.a>
  );
}

const buttonFocus =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/45 focus-visible:ring-offset-2 focus-visible:ring-offset-ink";

export function DownloadButton({
  large = false,
  compact = false,
}: {
  large?: boolean;
  compact?: boolean;
}) {
  const href = PRIMARY_DOWNLOAD?.url ?? "#install";
  const label = compact
    ? "Install"
    : PRIMARY_DOWNLOAD?.id === "macos"
      ? "Download for macOS"
      : PRIMARY_DOWNLOAD
        ? `Download for ${PRIMARY_DOWNLOAD.label}`
        : "Install";

  return (
    <a
      href={href}
      className={cn(
        buttonFocus,
        "inline-flex items-center justify-center gap-2 rounded-lg bg-accent font-medium text-accent-deep shadow-[0_8px_24px_-10px_rgb(255_179_71_/_0.65)] transition-[transform,background-color] hover:bg-accent-strong active:scale-[0.96]",
        large && "h-11 px-5 text-sm md:text-[15px]",
        compact && "h-9 px-3.5 text-xs",
        !large && !compact && "h-10 px-4 text-sm",
      )}
    >
      {PRIMARY_DOWNLOAD?.id === "macos" || !PRIMARY_DOWNLOAD ? (
        <AppleIcon className={large ? "h-4 w-4" : "h-3.5 w-3.5"} />
      ) : null}
      {label}
    </a>
  );
}

export function GitHubButton({
  large = false,
  compact = false,
}: {
  large?: boolean;
  compact?: boolean;
}) {
  return (
    <a
      href={GITHUB_URL}
      target="_blank"
      rel="noreferrer"
      className={cn(
        buttonFocus,
        "inline-flex items-center justify-center gap-2 rounded-lg border border-white/12 font-medium text-paper/80 transition-[transform,background-color,border-color,color] hover:border-white/22 hover:bg-white/[0.04] hover:text-paper active:scale-[0.96]",
        large && "h-11 px-5 text-sm md:text-[15px]",
        compact && "h-9 px-3.5 text-xs",
        !large && !compact && "h-10 px-4 text-sm",
      )}
    >
      <GitHubIcon className={large ? "h-4 w-4" : "h-3.5 w-3.5"} />
      {compact ? "Source" : "View on GitHub"}
    </a>
  );
}
