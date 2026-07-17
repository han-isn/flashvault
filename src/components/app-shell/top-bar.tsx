import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { Search, Upload, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { usePageTitle } from "@/hooks/use-page-title";
import { useVaultStore } from "@/stores/vault-store";

const searchPlaceholders: Record<string, string> = {
  "/": "Search library…",
  "/discover": "Search catalog…",
  "/downloads": "Search downloads…",
};

export function TopBar() {
  const location = useLocation();
  const pageTitle = usePageTitle();
  const searchQuery = useVaultStore((state) => state.searchQuery);
  const setSearchQuery = useVaultStore((state) => state.setSearchQuery);
  const setImportDialogOpen = useVaultStore((state) => state.setImportDialogOpen);
  const searchPlaceholder =
    searchPlaceholders[location.pathname] ?? "Search…";

  useEffect(() => {
    setSearchQuery("");
  }, [location.pathname, setSearchQuery]);

  return (
    <header className="relative flex h-14 shrink-0 items-center gap-4 border-b border-border-subtle bg-background/80 px-5 backdrop-blur-md">
      <h1 className="hidden min-w-[120px] font-display text-[15px] font-semibold tracking-tight sm:block">
        {pageTitle}
      </h1>

      <div className="mx-auto w-full max-w-lg flex-1">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle-foreground" />
          <Input
            data-search-input="true"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={searchPlaceholder}
            className="h-9 border-border-subtle bg-panel pl-9 pr-20 text-[13px]"
          />
          {searchQuery ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setSearchQuery("")}
              className="absolute right-10 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-subtle-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-border-strong md:right-12"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
          <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded border border-border-subtle bg-background px-1.5 py-0.5 font-mono text-[10px] text-subtle-foreground md:inline">
            ⌘K
          </kbd>
        </div>
      </div>

      <Button
        size="sm"
        variant="secondary"
        className="shrink-0"
        onClick={() => setImportDialogOpen(true)}
      >
        <Upload className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Import</span>
      </Button>
    </header>
  );
}
