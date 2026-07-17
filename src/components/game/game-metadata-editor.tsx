import { useState } from "react";
import { Pencil, Check, X } from "lucide-react";
import { toast } from "sonner";
import type { Game } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useVaultStore } from "@/stores/vault-store";

type GameMetadataEditorProps = {
  game: Game;
};

export function GameMetadataEditor({ game }: GameMetadataEditorProps) {
  const updateGameMetadata = useVaultStore((state) => state.updateGameMetadata);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(game.title);
  const [description, setDescription] = useState(game.description ?? "");
  const [tagsText, setTagsText] = useState(game.tags.join(", "));
  const [saving, setSaving] = useState(false);

  const startEdit = () => {
    setTitle(game.title);
    setDescription(game.description ?? "");
    setTagsText(game.tags.join(", "));
    setEditing(true);
  };

  const cancel = () => {
    setEditing(false);
  };

  const save = async () => {
    setSaving(true);
    try {
      const tags = tagsText
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean);
      await updateGameMetadata(game.id, {
        title,
        description,
        tags,
      });
      toast.success("Metadata updated");
      setEditing(false);
    } catch {
      toast.error("Could not save metadata");
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <Button variant="outline" size="sm" onClick={startEdit}>
        <Pencil className="h-3.5 w-3.5" />
        Edit details
      </Button>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-border-subtle bg-panel p-4">
      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-subtle-foreground">
        Edit metadata
      </p>
      <div className="space-y-2">
        <label className="text-xs text-muted-foreground">Title</label>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="space-y-2">
        <label className="text-xs text-muted-foreground">Description</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          className="flex w-full rounded-lg border border-border-subtle bg-background px-3 py-2 text-sm text-foreground focus-visible:border-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
        />
      </div>
      <div className="space-y-2">
        <label className="text-xs text-muted-foreground">Tags (comma-separated)</label>
        <Input value={tagsText} onChange={(e) => setTagsText(e.target.value)} />
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={cancel} disabled={saving}>
          <X className="h-3.5 w-3.5" />
          Cancel
        </Button>
        <Button size="sm" onClick={() => void save()} disabled={saving}>
          <Check className="h-3.5 w-3.5" />
          Save
        </Button>
      </div>
    </div>
  );
}
