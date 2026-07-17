import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Menu, X } from "lucide-react";
import {
  AppleIcon,
  GitHubIcon,
  LinuxIcon,
  WindowsIcon,
} from "@/components/brand-icons";
import { DownloadButton, GitHubButton } from "@/components/visuals";
import { FlashVaultLogo } from "@/components/flashvault-logo";
import {
  DOWNLOADS,
  hasMacosDownload,
  RELEASE_VERSION,
} from "@/lib/releases";
import {
  BREW_INSTALL,
  GITHUB_URL,
  LICENSE_URL,
  PLATFORMS,
} from "@/lib/site";
import { cn } from "@/lib/utils";

const navLinks = [
  { href: "#how", label: "How it works", section: "how" },
  { href: "#platforms", label: "Platforms", section: "platforms" },
  { href: "#install", label: "Install", section: "install" },
] as const;

const trackedSections = ["how", "platforms", "install"] as const;

const platformIcons = {
  macos: AppleIcon,
  windows: WindowsIcon,
  linux: LinuxIcon,
} as const;

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-ink";

function useActiveSection() {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const elements = trackedSections
      .map((id) => document.getElementById(id))
      .filter((element): element is HTMLElement => Boolean(element));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);

        if (visible[0]?.target.id) {
          setActive(visible[0].target.id);
        }
      },
      { rootMargin: "-45% 0px -45% 0px", threshold: [0, 0.15, 0.35, 0.6] },
    );

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  return active;
}

export function SiteNav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const activeSection = useActiveSection();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-[background-color,backdrop-filter,border-color] duration-300",
        scrolled || open
          ? "border-b border-white/[0.06] bg-ink/80 backdrop-blur-md"
          : "border-b border-transparent bg-transparent",
      )}
    >
      <div className="mx-auto max-w-6xl px-5 md:px-6">
        <div className="flex h-14 items-center justify-between gap-4 md:h-16">
          <a href="#" className={cn("group shrink-0", focusRing, "rounded-md")}>
            <FlashVaultLogo size="md" />
          </a>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
            {navLinks.map((link) => {
              const isActive = activeSection === link.section;
              return (
                <a
                  key={link.href}
                  href={link.href}
                  className={cn(
                    focusRing,
                    "relative rounded-md px-3 py-2 text-sm transition-colors",
                    isActive ? "text-paper" : "text-paper/45 hover:text-paper/75",
                  )}
                >
                  {link.label}
                  {isActive ? (
                    <span className="absolute bottom-1 left-3 right-3 h-px bg-accent/70" />
                  ) : null}
                </a>
              );
            })}
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              className={cn(
                focusRing,
                "ml-1 inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm text-paper/45 transition-colors hover:text-paper/75",
              )}
            >
              <GitHubIcon className="h-3.5 w-3.5" />
              GitHub
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <DownloadButton compact />
            <button
              type="button"
              className={cn(
                focusRing,
                "inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 text-paper/80 transition-colors hover:border-white/20 hover:bg-white/[0.03] md:hidden",
              )}
              onClick={() => setOpen((value) => !value)}
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
            >
              {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>

      <motion.div
        initial={false}
        animate={{ height: open ? "auto" : 0, opacity: open ? 1 : 0 }}
        transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
        className="overflow-hidden border-t border-white/[0.06] bg-ink/95 md:hidden"
      >
        <nav className="mx-auto max-w-6xl px-5 py-4" aria-label="Mobile">
          <div className="flex flex-col gap-1">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm text-paper/60 transition-colors hover:bg-white/[0.03] hover:text-paper"
              >
                {link.label}
              </a>
            ))}
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-paper/60 transition-colors hover:bg-white/[0.03] hover:text-paper"
            >
              <GitHubIcon className="h-3.5 w-3.5" />
              GitHub
            </a>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 border-t border-white/[0.06] pt-3">
            <DownloadButton compact />
            <GitHubButton compact />
          </div>
        </nav>
      </motion.div>
    </header>
  );
}

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-white/[0.06]">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 md:flex-row md:items-end md:justify-between md:px-6">
        <div>
          <a href="#" className={cn("inline-block", focusRing, "rounded-md")}>
            <FlashVaultLogo size="md" />
          </a>
          <p className="mt-2 max-w-sm text-sm text-subtle">
            Open-source local Flash library. MIT licensed.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-paper/40">
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 transition-colors hover:text-paper/70"
          >
            <GitHubIcon className="h-3.5 w-3.5" />
            Source
          </a>
          <a
            href={LICENSE_URL}
            target="_blank"
            rel="noreferrer"
            className="transition-colors hover:text-paper/70"
          >
            MIT License
          </a>
          <span className="tabular-nums text-paper/25">© {year}</span>
        </div>
      </div>
    </footer>
  );
}

const steps = [
  {
    number: "01",
    title: "Discover",
    body: "Browse Flashpoint Archive — thousands of Flash arcade titles in one catalog.",
  },
  {
    number: "02",
    title: "Save",
    body: "Add games to your library, keep them offline, or import SWFs you already own.",
  },
  {
    number: "03",
    title: "Play",
    body: "Launch instantly with Ruffle. No browser plugin. No dead Flash Player.",
  },
] as const;

export function HowItWorksSection() {
  return (
    <section id="how" className="border-t border-white/[0.06] py-20 md:py-24">
      <div className="mx-auto max-w-6xl px-5 md:px-6">
        <motion.h2
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-40px" }}
          transition={{ type: "spring", duration: 0.45, bounce: 0 }}
          className="max-w-lg font-display text-3xl font-semibold tracking-tight md:text-4xl"
        >
          Discover. Save. Play.
        </motion.h2>

        <div className="mt-12 grid gap-10 md:grid-cols-3 md:gap-12">
          {steps.map((step, index) => (
            <motion.div
              key={step.number}
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{
                type: "spring",
                duration: 0.45,
                bounce: 0,
                delay: index * 0.08,
              }}
            >
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent/80">
                {step.number}
              </p>
              <h3 className="mt-3 text-xl font-semibold tracking-tight">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{step.body}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

function platformStatusLabel(status: (typeof PLATFORMS)[number]["status"]) {
  if (status === "supported") return "Ready";
  return "Build from source";
}

export function PlatformsSection() {
  return (
    <section id="platforms" className="border-t border-white/[0.06] py-20 md:py-24">
      <div className="mx-auto max-w-6xl px-5 md:px-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-40px" }}
          transition={{ type: "spring", duration: 0.45, bounce: 0 }}
        >
          <h2 className="max-w-lg font-display text-3xl font-semibold tracking-tight md:text-4xl">
            Where it runs
          </h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-muted md:text-base">
            Desktop app built with Tauri. macOS ships today; Windows and Linux
            compile from the same repo.
          </p>
        </motion.div>

        <div className="mt-12 grid gap-8 border-t border-white/[0.06] pt-10 md:grid-cols-3 md:gap-10">
          {PLATFORMS.map((platform, index) => {
            const Icon = platformIcons[platform.id];
            const downloadReady =
              platform.id === "macos"
                ? hasMacosDownload
                : DOWNLOADS.some((item) => item.id === platform.id);

            return (
              <motion.div
                key={platform.id}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{
                  type: "spring",
                  duration: 0.45,
                  bounce: 0,
                  delay: index * 0.08,
                }}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className="h-5 w-5 text-paper/70" />
                  <h3 className="text-lg font-semibold tracking-tight">
                    {platform.name}
                  </h3>
                </div>
                <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.14em] text-accent/75">
                  {downloadReady ? "Download available" : platformStatusLabel(platform.status)}
                </p>
                <p className="mt-2 text-sm text-muted">{platform.requirement}</p>
                <p className="mt-1 text-sm leading-relaxed text-paper/45">
                  {platform.note}
                </p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function InstallSection() {
  return (
    <section id="install" className="border-t border-white/[0.06] py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-5 md:px-6">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ type: "spring", duration: 0.5, bounce: 0 }}
          className="max-w-2xl"
        >
          <h2 className="font-display text-3xl font-semibold tracking-tight md:text-5xl">
            Install FlashVault
          </h2>
          <p className="mt-3 text-muted">
            Free and open source. Local library — no account, no cloud.
          </p>
          <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.14em] text-subtle">
            v{RELEASE_VERSION}
          </p>
        </motion.div>

        <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-16">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ type: "spring", duration: 0.5, bounce: 0, delay: 0.05 }}
          >
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-accent/80">
              macOS · recommended
            </p>
            <h3 className="mt-2 text-xl font-semibold tracking-tight">Homebrew</h3>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
              Best path for unsigned builds — skips Chrome’s download scare and
              clears Gatekeeper quarantine for you. Newer Homebrew may ask you
              to trust this tap once.
            </p>
            <pre className="mt-5 overflow-x-auto rounded-xl bg-black/45 px-4 py-3.5 font-mono text-[12px] leading-relaxed text-accent outline outline-1 outline-white/[0.08] md:text-[13px]">
              {BREW_INSTALL}
            </pre>
            <p className="mt-3 text-sm text-paper/40">
              Need Homebrew first?{" "}
              <a
                href="https://brew.sh"
                target="_blank"
                rel="noreferrer"
                className="text-paper/65 underline-offset-2 transition-colors hover:text-paper hover:underline"
              >
                brew.sh
              </a>
            </p>

            {DOWNLOADS.length > 0 ? (
              <div className="mt-10">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-subtle">
                  Or direct download
                </p>
                <div className="mt-3 flex flex-wrap gap-2.5">
                  {DOWNLOADS.map((item) => {
                    const Icon = platformIcons[item.id];
                    return (
                      <a
                        key={item.id}
                        href={item.url}
                        className={cn(
                          focusRing,
                          "inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-white/12 bg-white/[0.04] px-5 text-sm font-medium text-paper/85 transition-[transform,background-color,border-color] hover:border-white/20 hover:bg-white/[0.07] active:scale-[0.96]",
                        )}
                      >
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </a>
                    );
                  })}
                </div>
                {hasMacosDownload ? (
                  <p className="mt-4 max-w-md text-pretty text-sm text-paper/40">
                    Zip tip: Chrome warning → Keep → Keep anyway. Unzip, move to
                    Applications, then double-click{" "}
                    <span className="text-paper/60">Open FlashVault</span>.
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="mt-10 text-sm text-muted">
                Direct downloads appear here when a release asset is published.
                Prefer Homebrew above, or build from source.
              </p>
            )}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ type: "spring", duration: 0.5, bounce: 0, delay: 0.12 }}
            className="border-t border-white/[0.06] pt-10 lg:border-l lg:border-t-0 lg:pl-16 lg:pt-0"
          >
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-accent/80">
              Any platform
            </p>
            <h3 className="mt-2 text-xl font-semibold tracking-tight">From source</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Node 20+, Rust stable. Clone the repo and run the desktop app in
              dev or produce a release bundle.
            </p>
            <pre className="mt-5 overflow-x-auto rounded-xl bg-black/45 px-4 py-3.5 font-mono text-[12px] leading-relaxed text-paper/70 outline outline-1 outline-white/[0.08]">
              {`git clone ${GITHUB_URL}.git
cd flashvault
npm install
npm run tauri dev`}
            </pre>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <GitHubButton />
              <a
                href={`${GITHUB_URL}#development`}
                target="_blank"
                rel="noreferrer"
                className={cn(
                  focusRing,
                  "inline-flex h-10 items-center justify-center rounded-lg border border-white/12 px-4 text-sm text-paper/70 transition-[transform,border-color,color] hover:border-white/22 hover:text-paper active:scale-[0.96]",
                )}
              >
                Build docs
              </a>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
