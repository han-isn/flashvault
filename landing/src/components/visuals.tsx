import { motion } from "framer-motion";
import { ChevronDown, Compass, Download, Library, Settings } from "lucide-react";
import { AppleIcon, GitHubIcon } from "@/components/brand-icons";
import { PRIMARY_DOWNLOAD } from "@/lib/releases";
import { GITHUB_URL } from "@/lib/site";
import { FlashVaultWordmark } from "@/components/flashvault-logo";
import { cn } from "@/lib/utils";

const covers = [
  { title: "Gun Mayhem", tone: "28 45% 22%" },
  { title: "Fancy Pants", tone: "42 40% 20%" },
  { title: "Alien Hominid", tone: "12 48% 22%" },
  { title: "Line Rider", tone: "200 28% 20%" },
  { title: "Crush the Castle", tone: "35 35% 18%" },
  { title: "Sonny", tone: "265 22% 20%" },
] as const;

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

export function AppPreview({ className }: { className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 28 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", duration: 0.75, bounce: 0, delay: 0.15 }}
      className={cn("relative w-full", className)}
    >
      <div className="flashvault-media relative overflow-hidden rounded-2xl bg-ink-secondary shadow-[0_40px_80px_-28px_rgb(0_0_0_/_0.85)]">
        <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-3">
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
          <span className="ml-3">
            <FlashVaultWordmark size="sm" className="text-white/40" />
          </span>
          <span className="ml-auto font-mono text-[10px] uppercase tracking-[0.14em] text-white/25">
            Library
          </span>
        </div>

        <div className="grid min-h-[280px] md:grid-cols-[200px_1fr]">
          <aside className="hidden border-r border-white/[0.06] bg-[#0a0c11] p-3 md:block">
            <p className="mb-3 px-2 font-display text-[13px] font-medium tracking-tight text-white/80">
              FlashVault
            </p>
            <nav className="space-y-0.5">
              {[
                { label: "Library", Icon: Library, active: true },
                { label: "Discover", Icon: Compass, active: false },
                { label: "Downloads", Icon: Download, active: false },
                { label: "Settings", Icon: Settings, active: false },
              ].map(({ label, Icon, active }) => (
                <div
                  key={label}
                  className={cn(
                    "relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px]",
                    active ? "bg-white/[0.055] text-paper" : "text-white/40",
                  )}
                >
                  {active ? (
                    <span className="absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-full bg-accent" />
                  ) : null}
                  <Icon className={cn("h-3.5 w-3.5", active && "text-accent")} strokeWidth={1.75} />
                  {label}
                </div>
              ))}
            </nav>
            <p className="mt-8 px-2 font-mono text-[10px] tabular-nums text-white/25">
              128 in library
            </p>
          </aside>

          <div className="bg-ink p-4 md:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <p className="font-display text-[15px] font-semibold tracking-tight">Library</p>
              <div className="h-8 w-40 rounded-lg border border-white/[0.06] bg-white/[0.03]" />
            </div>
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-3 md:grid-cols-3">
              {covers.map((cover, index) => (
                <motion.div
                  key={cover.title}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    type: "spring",
                    duration: 0.45,
                    bounce: 0,
                    delay: 0.28 + index * 0.05,
                  }}
                  className="flashvault-media group relative aspect-[3/4] overflow-hidden rounded-xl"
                  style={{
                    background: `linear-gradient(160deg, hsl(${cover.tone}), hsl(220 18% 8%))`,
                  }}
                >
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                  <p className="absolute inset-x-0 bottom-0 p-2.5 text-[11px] font-medium leading-snug text-white/90 md:text-xs">
                    {cover.title}
                  </p>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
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
