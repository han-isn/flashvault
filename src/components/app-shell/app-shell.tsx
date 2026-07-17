import { Toaster, toast } from "sonner";
import { useLocation } from "react-router-dom";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Sidebar } from "@/components/app-shell/sidebar";
import { TopBar } from "@/components/app-shell/top-bar";
import { PageTransition } from "@/components/app-shell/page-transition";
import { ImportSwfDialog } from "@/components/import-swf-dialog";
import { CreateCollectionDialog } from "@/components/create-collection-dialog";
import { TooltipProvider } from "@/components/ui/tooltip";
import { FlashVaultPreloader } from "@/components/ui/flashvault-preloader";
import { Button } from "@/components/ui/button";
import { useVaultBootstrap } from "@/hooks/use-vault-bootstrap";
import { isTauri } from "@/lib/env";
import { useVaultStore } from "@/stores/vault-store";
import { useDownloadSimulator } from "@/hooks/use-download-simulator";
import { useDownloadToasts } from "@/hooks/use-download-toasts";
import { useKeyboardShortcuts } from "@/hooks/use-keyboard-shortcuts";
import { ActiveDownloadBar } from "@/components/app-shell/active-download-bar";
import { cn } from "@/lib/utils";

export function AppShell() {
  const location = useLocation();
  const isPlayer = location.pathname.startsWith("/player");
  useVaultBootstrap();
  useDownloadSimulator();
  useDownloadToasts();
  useKeyboardShortcuts();
  const isHydrated = useVaultStore((state) => state.isHydrated);
  const hydrateError = useVaultStore((state) => state.hydrateError);
  const hydrate = useVaultStore((state) => state.hydrate);
  const createCollectionDialogOpen = useVaultStore(
    (state) => state.createCollectionDialogOpen,
  );
  const setCreateCollectionDialogOpen = useVaultStore(
    (state) => state.setCreateCollectionDialogOpen,
  );
  const createCollection = useVaultStore((state) => state.createCollection);
  const showLoading = isTauri() && !isHydrated;

  return (
    <TooltipProvider>
      <div className="flex h-full overflow-hidden bg-background">
        {!isPlayer ? <Sidebar /> : null}
        <div className="flex min-w-0 flex-1 flex-col">
          {!isPlayer ? <TopBar /> : null}
          {hydrateError ? (
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-destructive/30 bg-destructive/10 px-5 py-2.5">
              <div className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
                <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
                <span className="truncate">
                  Could not load library: {hydrateError}
                </span>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  useVaultStore.setState({ hydrateError: null, isHydrated: false });
                  void hydrate();
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Retry
              </Button>
            </div>
          ) : null}
          <main
            data-app-main
            className={cn(
              "relative min-h-0 flex-1",
              isPlayer ? "overflow-hidden bg-black" : "overflow-y-auto bg-background px-5 py-5",
            )}
          >
            <PageTransition />
            {showLoading ? (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-background">
                <FlashVaultPreloader label="Loading library…" />
              </div>
            ) : null}
          </main>
        </div>
        <ImportSwfDialog />
        <CreateCollectionDialog
          open={createCollectionDialogOpen}
          onOpenChange={setCreateCollectionDialogOpen}
          onCreate={async ({ name, description }) => {
            const collection = await createCollection(name, description);
            if (collection) {
              toast.success("Collection created", { description: collection.name });
            }
          }}
        />
        <ActiveDownloadBar />
        <Toaster
          position="bottom-right"
          theme="dark"
          toastOptions={{
            classNames: {
              toast:
                "rounded-lg border border-border-strong bg-elevated text-foreground shadow-lg",
            },
          }}
        />
      </div>
    </TooltipProvider>
  );
}
