import { useCallback, useEffect, useState } from "react";
import {
  AUTOSAVE_SLOT,
  createSnapshot,
  deleteGameSaveSlot,
  getLatestSaveSlot,
  hasAnySaveData,
  listGameSaveSlots,
  readGameSaveSlot,
  writeGameSaveSlot,
  type GameSaveSlotInfo,
} from "@/lib/game-saves";

export function useGameSaves(
  gameId: string | undefined,
  movieUrl?: string | null,
) {
  const [slots, setSlots] = useState<GameSaveSlotInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [latestSlot, setLatestSlot] = useState<GameSaveSlotInfo | null>(null);

  const refresh = useCallback(async () => {
    if (!gameId) {
      setSlots([]);
      setLatestSlot(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const nextSlots = await listGameSaveSlots(gameId);
      const nextLatest = await getLatestSaveSlot(gameId);
      setSlots(nextSlots);
      setLatestSlot(nextLatest);
    } finally {
      setLoading(false);
    }
  }, [gameId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const saveToSlot = useCallback(
    async (slot: number, label?: string) => {
      if (!gameId) return false;
      const snapshot = createSnapshot(gameId, slot, { label, movieUrl });
      if (Object.keys(snapshot.entries).length === 0) {
        return false;
      }
      await writeGameSaveSlot(gameId, snapshot);
      await refresh();
      return true;
    },
    [gameId, movieUrl, refresh],
  );

  const loadFromSlot = useCallback(
    async (slot: number) => {
      if (!gameId) return null;
      return readGameSaveSlot(gameId, slot);
    },
    [gameId],
  );

  const removeSlot = useCallback(
    async (slot: number) => {
      if (!gameId) return;
      await deleteGameSaveSlot(gameId, slot);
      await refresh();
    },
    [gameId, refresh],
  );

  const autosave = useCallback(async () => {
    return saveToSlot(AUTOSAVE_SLOT);
  }, [saveToSlot]);

  const hasSaves = gameId ? hasAnySaveData(slots, gameId, movieUrl) : false;

  return {
    slots,
    latestSlot,
    loading,
    hasSaves,
    refresh,
    saveToSlot,
    loadFromSlot,
    removeSlot,
    autosave,
  };
}
