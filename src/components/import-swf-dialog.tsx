import { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { FileUp, FolderOpen, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { DialogContent, DialogRoot } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { platform } from "@/lib/platform";
import { vaultApi } from "@/lib/tauri/vault-api";
import { useVaultStore } from "@/stores/vault-store";

type PendingFile = {
  fileName: string;
  sourcePath: string;
  title: string;
};

function titleFromFileName(fileName: string) {
  return fileName.replace(/\.swf$/i, "").replace(/[-_]+/g, " ").trim();
}

export function ImportSwfDialog() {
  const openState = useVaultStore((state) => state.importDialogOpen);
  const setOpen = useVaultStore((state) => state.setImportDialogOpen);
  const importGames = useVaultStore((state) => state.importGames);
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [importing, setImporting] = useState(false);

  const reset = () => setFiles([]);

  const addPaths = (paths: string[]) => {
    setFiles((current) => {
      const next = [...current];
      for (const sourcePath of paths) {
        const fileName = sourcePath.split(/[/\\]/).pop() ?? "imported.swf";
        if (next.some((item) => item.sourcePath === sourcePath)) continue;
        next.push({
          fileName,
          sourcePath,
          title: titleFromFileName(fileName),
        });
      }
      return next;
    });
  };

  const pickFiles = async () => {
    if (platform.isDesktop) {
      const selected = await open({
        multiple: true,
        filters: [{ name: "Flash SWF", extensions: ["swf"] }],
      });
      if (!selected) return;
      const paths = Array.isArray(selected) ? selected : [selected];
      addPaths(paths);
      return;
    }

    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".swf";
    input.multiple = true;
    input.onchange = () => {
      const list = input.files;
      if (!list) return;
      setFiles((current) => {
        const next = [...current];
        Array.from(list).forEach((file) => {
          if (next.some((item) => item.fileName === file.name)) return;
          next.push({
            fileName: file.name,
            sourcePath: file.name,
            title: titleFromFileName(file.name),
          });
        });
        return next;
      });
    };
    input.click();
  };

  const pickFolder = async () => {
    if (!platform.isDesktop) {
      toast.message("Folder import requires the desktop app");
      return;
    }
    const selected = await open({ directory: true, multiple: false });
    if (!selected || Array.isArray(selected)) return;
    const paths = await vaultApi.listSwfInFolder(selected);
    if (paths.length === 0) {
      toast.error("No SWF files found in that folder");
      return;
    }
    addPaths(paths);
    toast.success(`Found ${paths.length} SWF files`);
  };

  const handleImport = async () => {
    if (files.length === 0) {
      toast.error("Choose at least one SWF");
      return;
    }

    setImporting(true);
    try {
      const { imported, skipped } = await importGames(
        files.map((file) => ({
          title: file.title.trim() || titleFromFileName(file.fileName),
          fileName: file.fileName,
          sourcePath: file.sourcePath,
        })),
      );

      if (imported.length > 0) {
        toast.success(
          imported.length === 1
            ? `${imported[0].title} imported`
            : `${imported.length} games imported`,
        );
      }
      if (skipped.length > 0) {
        toast.message(`${skipped.length} skipped`, {
          description: skipped.join(", "),
        });
      }

      if (imported.length > 0) {
        reset();
        setOpen(false);
      }
    } finally {
      setImporting(false);
    }
  };

  return (
    <DialogRoot
      open={openState}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogContent
        title="Import SWF"
        description="Add local Flash games to your library. Multiple files supported."
      >
        <div className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => void pickFiles()}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border-strong bg-panel/50 px-4 py-10 text-sm text-muted-foreground transition-colors hover:border-border-strong hover:bg-panel hover:text-foreground"
            >
              <FileUp className="h-4 w-4" />
              Choose .swf files
            </button>
            <button
              type="button"
              onClick={() => void pickFolder()}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border-strong bg-panel/50 px-4 py-10 text-sm text-muted-foreground transition-colors hover:border-border-strong hover:bg-panel hover:text-foreground"
            >
              <FolderOpen className="h-4 w-4" />
              Import folder
            </button>
          </div>

          {files.length > 0 ? (
            <ul className="max-h-48 space-y-2 overflow-y-auto rounded-lg border border-border-subtle p-2">
              {files.map((file) => (
                <li
                  key={file.sourcePath}
                  className="flex items-center gap-2 rounded-md bg-panel px-2 py-1.5"
                >
                  <Input
                    value={file.title}
                    onChange={(event) => {
                      const value = event.target.value;
                      setFiles((current) =>
                        current.map((item) =>
                          item.sourcePath === file.sourcePath
                            ? { ...item, title: value }
                            : item,
                        ),
                      );
                    }}
                    className="h-8 flex-1 border-0 bg-transparent px-1"
                  />
                  <button
                    type="button"
                    aria-label={`Remove ${file.fileName}`}
                    onClick={() =>
                      setFiles((current) =>
                        current.filter((item) => item.sourcePath !== file.sourcePath),
                      )
                    }
                    className="rounded p-1 text-subtle-foreground hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={importing}>
              Cancel
            </Button>
            <Button onClick={() => void handleImport()} disabled={importing || files.length === 0}>
              {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {importing
                ? "Importing…"
                : files.length > 1
                  ? `Import ${files.length} games`
                  : "Import to library"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </DialogRoot>
  );
}
