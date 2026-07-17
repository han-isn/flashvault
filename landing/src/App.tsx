import { motion } from "framer-motion";
import {
  DownloadButton,
  GitHubButton,
  ScrollHint,
} from "@/components/visuals";
import {
  HowItWorksSection,
  InstallSection,
  PlatformsSection,
  SiteFooter,
  SiteNav,
} from "@/components/sections";

export default function App() {
  return (
    <div className="overflow-x-hidden">
      <SiteNav />

      <section className="relative min-h-[100svh] overflow-hidden">
        <div className="pointer-events-none absolute inset-0">
          <div className="vault-grid absolute inset-0 opacity-40" />
          <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-ink via-ink/80 to-transparent" />
          <div className="absolute left-1/2 top-[12%] h-[380px] w-[640px] -translate-x-1/2 rounded-full bg-accent/[0.07] blur-[110px]" />
        </div>

        <div className="relative mx-auto flex min-h-[100svh] max-w-6xl flex-col px-5 pb-16 pt-24 md:px-6 md:pb-20 md:pt-28">
          <div className="grid flex-1 items-end gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-center lg:gap-12">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", duration: 0.55, bounce: 0 }}
              className="max-w-xl"
            >
              <p className="font-display text-2xl font-semibold tracking-tight text-accent md:text-3xl">
                FlashVault
              </p>
              <h1 className="mt-4 font-display text-4xl font-semibold leading-[1.05] tracking-tight md:text-6xl">
                Flash games. Offline. Yours.
              </h1>
              <p className="mt-4 max-w-md text-[15px] leading-relaxed text-paper/60 md:text-base">
                Open-source desktop library for Flash-era games — Flashpoint
                Archive, local saves, Ruffle playback. No plugin. No cloud.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <DownloadButton large />
                <GitHubButton large />
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", duration: 0.75, bounce: 0, delay: 0.12 }}
              className="relative lg:translate-y-2"
            >
              <img
                src="/banner.png"
                alt="FlashVault library — browse, filter, and play offline"
                width={2560}
                height={1680}
                className="flashvault-media w-full rounded-2xl shadow-[0_40px_80px_-28px_rgb(0_0_0_/_0.85)]"
                decoding="async"
                fetchPriority="high"
              />
            </motion.div>
          </div>
        </div>

        <ScrollHint />
      </section>

      <HowItWorksSection />
      <PlatformsSection />
      <InstallSection />
      <SiteFooter />
    </div>
  );
}
