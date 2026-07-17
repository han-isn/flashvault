import { invoke } from "@tauri-apps/api/core";
import type { GameSaveSnapshot, GameSaveSlotInfo } from "@/lib/game-saves";

export const saveApi = {
  listSlots: (gameId: string) =>
    invoke<GameSaveSlotInfo[]>("list_game_save_slots", { gameId }),
  readSlot: (gameId: string, slot: number) =>
    invoke<GameSaveSnapshot | null>("read_game_save_slot", { gameId, slot }),
  writeSlot: (gameId: string, snapshot: GameSaveSnapshot) =>
    invoke<void>("write_game_save_slot", { gameId, snapshot }),
  deleteSlot: (gameId: string, slot: number) =>
    invoke<void>("delete_game_save_slot", { gameId, slot }),
  clearProgress: (gameId: string) =>
    invoke<void>("clear_game_save_progress", { gameId }),
};
