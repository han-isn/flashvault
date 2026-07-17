import { useEffect, useRef, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { platform } from "@/lib/platform";
import { formatBytes } from "@/lib/utils";
import { vaultApi, type StorageBreakdown } from "@/lib/tauri/vault-api";
import { useVaultStore } from "@/stores/vault-store";
import { catalogProviders } from "@/data/providers";

function downloadJson(filename: string, content: string) {
  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function SettingsPage() {
  const vaultPath = useVaultStore((state) => state.vaultPath);
  const gameCount = useVaultStore((state) => state.games.length);
  const storageBytes = useVaultStore((state) => state.storageBytes);
  const isHydrated = useVaultStore((state) => state.isHydrated);
  const exportVault = useVaultStore((state) => state.exportVault);
  const importVault = useVaultStore((state) => state.importVault);
  const preferences = useVaultStore((state) => state.preferences);
  const getDisabledProviders = useVaultStore((state) => state.getDisabledProviders);
  const setDisabledProviders = useVaultStore((state) => state.setDisabledProviders);
  const setPreference = useVaultStore((state) => state.setPreference);
  const clearCatalogCache = useVaultStore((state) => state.clearCatalogCache);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [breakdown, setBreakdown] = useState<StorageBreakdown | null>(null);
  const [disabled, setDisabled] = useState<string[]>([]);
  const [cacheTtl, setCacheTtl] = useState("3600");
  const [defaultFullscreen, setDefaultFullscreen] = useState(false);

  useEffect(() => {
    setDisabled(getDisabledProviders());
    setCacheTtl(preferences.catalog_cache_ttl_secs ?? "3600");
    setDefaultFullscreen(preferences.default_fullscreen === "true");
  }, [preferences, getDisabledProviders]);

  useEffect(() => {
    if (!platform.isDesktop) return;
    void vaultApi.getStorageBreakdown().then(setBreakdown).catch(() => undefined);
  }, [gameCount, storageBytes]);

  const toggleProvider = async (providerId: string) => {
    const next = disabled.includes(providerId)
      ? disabled.filter((id) => id !== providerId)
      : [...disabled, providerId];
    setDisabled(next);
    await setDisabledProviders(next);
    toast.success(next.includes(providerId) ? "Disabled" : "Enabled");
  };

  const handleExport = async () => {
    const payload = await exportVault();
    if (!payload) {
      toast.error("Nothing to export");
      return;
    }
    downloadJson("flashvault-export.json", payload);
    toast.success("Exported");
  };

  const handleImportText = async (text: string) => {
    const result = await importVault(text);
    if (!result) {
      toast.error("Invalid JSON");
      return;
    }
    toast.success(`Imported ${result.importedGames} games`);
  };

  const handleImport = async () => {
    if (platform.isDesktop) {
      const selected = await open({
        multiple: false,
        filters: [{ name: "JSON", extensions: ["json"] }],
      });
      if (!selected || Array.isArray(selected)) return;
      const result = await vaultApi.importVaultFile(selected);
      toast.success(`Imported ${result.importedGames} games`);
      await useVaultStore.getState().refreshVault();
      return;
    }
    fileInputRef.current?.click();
  };

  const savePlayerPrefs = async () => {
    await setPreference("default_fullscreen", defaultFullscreen ? "true" : "false");
    await setPreference("catalog_cache_ttl_secs", cacheTtl);
    toast.success("Saved");
  };

  const handleClearCache = async () => {
    const cleared = await clearCatalogCache();
    toast.success(`Cleared ${cleared} cache entries`);
    if (platform.isDesktop) {
      void vaultApi.getStorageBreakdown().then(setBreakdown);
    }
  };

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === "string") {
              void handleImportText(reader.result);
            }
          };
          reader.readAsText(file);
          event.target.value = "";
        }}
      />

      <div className="grid gap-3 xl:grid-cols-2">
        <Card>
          <CardContent className="space-y-3 pt-5">
            <p className="font-medium">Storage</p>
            <Input
              readOnly
              value={
                isHydrated
                  ? vaultPath ?? "~/Library/Application Support/FlashVault"
                  : "Loading…"
              }
            />
            <p className="text-xs tabular-nums text-subtle-foreground">
              {gameCount} games
              {storageBytes !== undefined ? ` · ${formatBytes(storageBytes)}` : ""}
              {breakdown ? ` · ${breakdown.catalogCacheEntries} cache` : ""}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 pt-5">
            <p className="font-medium">Catalog</p>
            <div className="space-y-2">
              {catalogProviders
                .filter((provider) => provider.id !== "user-import")
                .map((provider) => {
                  const isDisabled = disabled.includes(provider.id);
                  return (
                    <label
                      key={provider.id}
                      className="flex min-h-10 cursor-pointer items-center justify-between rounded-lg bg-white/[0.03] px-3 py-2 text-sm"
                    >
                      <span className={isDisabled ? "text-subtle-foreground line-through" : ""}>
                        {provider.name}
                      </span>
                      <input
                        type="checkbox"
                        checked={!isDisabled}
                        onChange={() => void toggleProvider(provider.id)}
                        className="accent-accent"
                      />
                    </label>
                  );
                })}
            </div>
            <Button variant="outline" size="sm" onClick={() => void handleClearCache()}>
              Clear cache
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 pt-5">
            <p className="font-medium">Player</p>
            <label className="flex min-h-10 items-center justify-between text-sm">
              <span>Start in fullscreen</span>
              <input
                type="checkbox"
                checked={defaultFullscreen}
                onChange={(e) => setDefaultFullscreen(e.target.checked)}
                className="accent-accent"
              />
            </label>
            <div className="space-y-1.5">
              <label className="text-xs text-subtle-foreground">Cache TTL (sec)</label>
              <Input
                value={cacheTtl}
                onChange={(e) => setCacheTtl(e.target.value)}
                className="tabular-nums"
              />
            </div>
            <Button variant="secondary" size="sm" onClick={() => void savePlayerPrefs()}>
              Save
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 pt-5">
            <p className="font-medium">Library backup</p>
            <p className="text-sm text-muted-foreground">Metadata only — SWFs stay on disk.</p>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => void handleExport()}>
                Export
              </Button>
              <Button variant="outline" onClick={() => void handleImport()}>
                Import
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
