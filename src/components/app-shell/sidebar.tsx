import { Link, NavLink } from "react-router-dom";
import {
  Compass,
  Download,
  FolderPlus,
  Library,
  Settings,
} from "lucide-react";
import { FlashVaultLogo } from "@/components/brand/flashvault-logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useVaultStore } from "@/stores/vault-store";

const browseNav = [
  { to: "/", label: "Library", icon: Library, end: true },
  { to: "/discover", label: "Discover", icon: Compass },
] as const;

const manageNav = [
  {
    to: "/downloads",
    label: "Downloads",
    icon: Download,
    badge: "downloads" as const,
  },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

function NavItem({
  to,
  label,
  icon: Icon,
  end,
  badge,
  activeCount,
}: {
  to: string;
  label: string;
  icon: typeof Library;
  end?: boolean;
  badge?: "downloads";
  activeCount?: number;
}) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          "flashvault-focus group relative flex min-h-10 items-center gap-2.5 rounded-lg py-2 pl-3.5 pr-2.5 text-[13px] transition-colors",
          isActive
            ? "bg-white/[0.055] font-medium text-foreground"
            : "text-muted-foreground hover:bg-white/[0.03] hover:text-foreground",
        )
      }
      onClick={() => {
        window.requestAnimationFrame(() => {
          document.querySelector<HTMLElement>("[data-app-main]")?.scrollTo({ top: 0 });
        });
      }}
    >
      {({ isActive }) => (
        <>
          <span
            aria-hidden
            className={cn(
              "absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-full bg-accent transition-[opacity,transform] duration-200",
              isActive ? "opacity-100" : "opacity-0 group-hover:opacity-40",
            )}
          />
          <Icon
            className={cn(
              "h-4 w-4 shrink-0 transition-colors",
              isActive ? "text-accent" : "opacity-70 group-hover:opacity-100",
            )}
            strokeWidth={1.75}
          />
          <span className="min-w-0 flex-1 truncate">{label}</span>
          {badge === "downloads" && activeCount && activeCount > 0 ? (
            <span className="rounded-md bg-accent/15 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-accent">
              {activeCount}
            </span>
          ) : null}
        </>
      )}
    </NavLink>
  );
}

export function Sidebar() {
  const gameCount = useVaultStore((state) => state.games.length);
  const collectionCount = useVaultStore((state) => state.collections.length);
  const setCreateCollectionDialogOpen = useVaultStore(
    (state) => state.setCreateCollectionDialogOpen,
  );
  const activeDownloads = useVaultStore(
    (state) =>
      state.downloads.filter(
        (download) =>
          download.status === "downloading" ||
          download.status === "queued" ||
          download.status === "paused",
      ).length,
  );

  return (
    <aside className="flex h-full w-[212px] shrink-0 flex-col border-r border-border-subtle bg-background-secondary px-3 py-4">
      <Link to="/" className="flashvault-focus mb-5 block rounded-md px-1 py-0.5">
        <FlashVaultLogo size="md" showMark />
      </Link>

      <nav className="flex flex-1 flex-col gap-5 overflow-y-auto scrollbar-none">
        <div className="space-y-0.5">
          {browseNav.map((item) => (
            <NavItem key={item.to} {...item} />
          ))}
        </div>

        <div className="space-y-0.5">
          {manageNav.map((item) => (
            <NavItem
              key={item.to}
              to={item.to}
              label={item.label}
              icon={item.icon}
              activeCount={
                "badge" in item && item.badge === "downloads" ? activeDownloads : undefined
              }
            />
          ))}
        </div>
      </nav>

      <div className="mt-3 space-y-2">
        <Button
          size="sm"
          variant="secondary"
          className="w-full justify-start"
          onClick={() => setCreateCollectionDialogOpen(true)}
        >
          <FolderPlus className="h-3.5 w-3.5" />
          Collection
          {collectionCount > 0 ? (
            <span className="ml-auto font-mono text-[10px] tabular-nums text-subtle-foreground">
              {collectionCount}
            </span>
          ) : null}
        </Button>
        <p className="px-1 font-mono text-[10px] tabular-nums text-subtle-foreground">
          {gameCount} in library
        </p>
      </div>
    </aside>
  );
}
