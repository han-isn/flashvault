import { useState } from "react";
import { FolderOpen, RotateCcw, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DialogContent, DialogRoot } from "@/components/ui/dialog";
import { cn, formatRelativeTime } from "@/lib/utils";
import {
  AUTOSAVE_SLOT,
  MANUAL_SAVE_SLOTS,
  type GameSaveSlotInfo,
} from "@/lib/game-saves";

type SaveSlotPanelProps = {
  slots: GameSaveSlotInfo[];
  activeSlot?: number | null;
  onSlotLoaded: (slot: number) => void;
  onSaveSlot: (slot: number) => Promise<boolean>;
  onDeleteSlot: (slot: number) => Promise<void>;
  onNewGame: () => void;
  onClearAllProgress: () => Promise<void>;
  /** When true, hide the floating bar (fullscreen immersion). */
  hidden?: boolean;
  className?: string;
};

function slotInfo(slots: GameSaveSlotInfo[], slot: number) {
  return slots.find((item) => item.slot === slot);
}

function slotLabel(slot: number) {
  return slot === AUTOSAVE_SLOT ? "Quick save" : `Slot ${slot}`;
}

export function SaveSlotPanel({
  slots,
  activeSlot,
  onSlotLoaded,
  onSaveSlot,
  onDeleteSlot,
  onNewGame,
  onClearAllProgress,
  hidden = false,
  className,
}: SaveSlotPanelProps) {
  const [busy, setBusy] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  const latest = [...slots].sort(
    (a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime(),
  )[0];

  const runSave = async (slot: number) => {
    setBusy(true);
    try {
      const saved = await onSaveSlot(slot);
      if (!saved) {
        toast.message("Nothing to save yet", {
          description: "Play a bit first — the game hasn’t written data.",
        });
        return;
      }
      toast.success(slot === AUTOSAVE_SLOT ? "Saved" : `Saved to slot ${slot}`);
    } finally {
      setBusy(false);
    }
  };

  const runLoad = (slot: number) => {
    onSlotLoaded(slot);
    setManageOpen(false);
    toast.success(slot === AUTOSAVE_SLOT ? "Loaded" : `Loaded slot ${slot}`);
  };

  const runDelete = async (slot: number) => {
    setBusy(true);
    try {
      await onDeleteSlot(slot);
      toast.success("Deleted");
    } finally {
      setBusy(false);
    }
  };

  const handleClearAll = async () => {
    setClearing(true);
    try {
      await onClearAllProgress();
      setClearConfirmOpen(false);
      setManageOpen(false);
      toast.success("Progress cleared");
    } finally {
      setClearing(false);
    }
  };

  if (hidden) return null;

  return (
    <>
      {/* Compact overlay — never steals stage height. */}
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center p-3",
          className,
        )}
      >
        <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-white/10 bg-black/75 p-1 shadow-[0_12px_40px_-16px_rgb(0_0_0_/_0.9)] backdrop-blur-md">
          <Button
            size="sm"
            variant="secondary"
            className="h-9"
            disabled={busy}
            onClick={() => void runSave(AUTOSAVE_SLOT)}
          >
            <Save className="h-3.5 w-3.5" />
            Save
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-9 text-white/80 hover:bg-white/10 hover:text-white"
            disabled={busy || !latest}
            onClick={() => latest && runLoad(latest.slot)}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            Load
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-9 text-white/80 hover:bg-white/10 hover:text-white"
            disabled={busy}
            onClick={() => setManageOpen(true)}
          >
            Slots
          </Button>
        </div>
      </div>

      <DialogRoot open={manageOpen} onOpenChange={setManageOpen}>
        <DialogContent
          title="Save slots"
          description="Manual backups. Leaving the player still autosaves."
        >
          <div className="space-y-2">
            {[AUTOSAVE_SLOT, ...MANUAL_SAVE_SLOTS].map((slot) => {
              const info = slotInfo(slots, slot);
              const active = activeSlot === slot;
              return (
                <div
                  key={slot}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5",
                    active ? "bg-white/[0.08]" : "bg-white/[0.03]",
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{slotLabel(slot)}</p>
                    <p className="text-xs tabular-nums text-muted-foreground">
                      {info
                        ? formatRelativeTime(info.savedAt)
                        : "Empty"}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy || !info}
                      onClick={() => runLoad(slot)}
                    >
                      Load
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busy}
                      onClick={() => void runSave(slot)}
                    >
                      Save
                    </Button>
                    {info ? (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="text-muted-foreground"
                        disabled={busy}
                        aria-label={`Delete ${slotLabel(slot)}`}
                        onClick={() => void runDelete(slot)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap justify-between gap-2 border-t border-border-subtle pt-4">
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                onNewGame();
                setManageOpen(false);
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              New game
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              onClick={() => setClearConfirmOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear all
            </Button>
          </div>
        </DialogContent>
      </DialogRoot>

      <DialogRoot open={clearConfirmOpen} onOpenChange={setClearConfirmOpen}>
        <DialogContent
          title="Clear all progress?"
          description="Removes every slot and in-game save data for this title."
        >
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setClearConfirmOpen(false)}>
              <X className="h-3.5 w-3.5" />
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={clearing}
              onClick={() => void handleClearAll()}
            >
              Clear everything
            </Button>
          </div>
        </DialogContent>
      </DialogRoot>
    </>
  );
}
