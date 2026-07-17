import { useEffect, useState } from "react";
import { DialogContent, DialogRoot } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type CreateCollectionDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (input: { name: string; description?: string }) => Promise<void>;
  mode?: "create" | "edit";
  initialName?: string;
  initialDescription?: string;
};

export function CreateCollectionDialog({
  open,
  onOpenChange,
  onCreate,
  mode = "create",
  initialName = "",
  initialDescription = "",
}: CreateCollectionDialogProps) {
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setName(initialName);
      setDescription(initialDescription);
    }
  }, [open, initialName, initialDescription]);

  const reset = () => {
    setName(initialName);
    setDescription(initialDescription);
    setSubmitting(false);
  };

  const handleCreate = async () => {
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      await onCreate({
        name: name.trim(),
        description: description.trim() || undefined,
      });
      reset();
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DialogRoot
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) reset();
      }}
    >
      <DialogContent
        title={mode === "edit" ? "Edit collection" : "New collection"}
        description={mode === "edit" ? "Rename this collection." : "Group games you want together."}
      >
        <div className="space-y-4">
          <label className="block">
            <span className="mb-2 block font-mono text-[10px] uppercase tracking-[0.14em] text-subtle-foreground">
              Name
            </span>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Tower defense nights"
              autoFocus
            />
          </label>
          <label className="block">
            <span className="mb-2 block font-mono text-[10px] uppercase tracking-[0.14em] text-subtle-foreground">
              Description
            </span>
            <Input
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Optional"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button disabled={!name.trim() || submitting} onClick={() => void handleCreate()}>
              {mode === "edit" ? "Save" : "Create"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </DialogRoot>
  );
}
