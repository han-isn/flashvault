import { isTauri } from "@/lib/env";
import { saveApi } from "@/lib/tauri/save-api";

export const MANUAL_SAVE_SLOTS = [1, 2, 3] as const;
export type ManualSaveSlot = (typeof MANUAL_SAVE_SLOTS)[number];
export const AUTOSAVE_SLOT = 0;

export type GameSaveSnapshot = {
  slot: number;
  label?: string;
  savedAt: string;
  entries: Record<string, string>;
  /** Movie URL used when the snapshot was taken — used to remap keys on restore. */
  movieUrl?: string;
};

export type GameSaveSlotInfo = {
  slot: number;
  label: string;
  savedAt: string;
  entryCount: number;
};

/**
 * Prefixes Ruffle may use for SharedObject localStorage keys for this game.
 * Ruffle keys are typically `{hostname}{path…}` without a URL scheme.
 */
export function solMatchTokens(gameId: string, movieUrl?: string | null): string[] {
  const tokens = new Set<string>();
  tokens.add(`/games/${gameId}/`);
  tokens.add(`games/${gameId}/`);

  const raw = movieUrl?.trim();
  if (!raw) return [...tokens];

  try {
    const parsed = new URL(raw);
    const path = parsed.pathname || "/";
    const slash = path.lastIndexOf("/");
    const dir = slash >= 0 ? path.slice(0, slash + 1) : "/";
    tokens.add(`${parsed.hostname}${dir}`);
    tokens.add(`${parsed.host}${dir}`);
    // Full movie path prefix (without filename) — covers nested SOLs.
    tokens.add(`${parsed.hostname}${path}`);
  } catch {
    // ignore unparseable movie URLs
  }

  return [...tokens];
}

function keyMatchesGame(key: string, gameId: string, movieUrl?: string | null) {
  return solMatchTokens(gameId, movieUrl).some(
    (token) => key.includes(token) || key.startsWith(token),
  );
}

export function isSolStorageValue(value: string) {
  try {
    const decoded = atob(value);
    return (
      decoded.charCodeAt(0) === 0 &&
      decoded.charCodeAt(1) === 191 &&
      decoded.slice(6, 10) === "TCSO" &&
      [0, 4, 0, 0, 0, 0].every((byte, index) => decoded.charCodeAt(10 + index) === byte)
    );
  } catch {
    return false;
  }
}

export function collectRuffleSaves(gameId: string, movieUrl?: string | null) {
  const entries: Record<string, string> = {};

  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (!key) continue;
    const value = localStorage.getItem(key);
    if (!value || !isSolStorageValue(value)) continue;
    if (keyMatchesGame(key, gameId, movieUrl)) {
      entries[key] = value;
    }
  }

  return entries;
}

/** Remap SharedObject keys from an old movie host/path to the current one. */
export function remapSaveEntries(
  entries: Record<string, string>,
  fromMovieUrl: string | undefined,
  toMovieUrl: string | undefined,
): Record<string, string> {
  if (!fromMovieUrl || !toMovieUrl || fromMovieUrl === toMovieUrl) {
    return entries;
  }

  let fromPrefix: string | null = null;
  let toPrefix: string | null = null;
  try {
    const from = new URL(fromMovieUrl);
    const to = new URL(toMovieUrl);
    const fromDir = from.pathname.slice(0, from.pathname.lastIndexOf("/") + 1);
    const toDir = to.pathname.slice(0, to.pathname.lastIndexOf("/") + 1);
    fromPrefix = `${from.hostname}${fromDir}`;
    toPrefix = `${to.hostname}${toDir}`;
  } catch {
    return entries;
  }

  if (!fromPrefix || !toPrefix || fromPrefix === toPrefix) {
    return entries;
  }

  const remapped: Record<string, string> = {};
  for (const [key, value] of Object.entries(entries)) {
    if (key.startsWith(fromPrefix)) {
      remapped[toPrefix + key.slice(fromPrefix.length)] = value;
    } else {
      remapped[key] = value;
    }
  }
  return remapped;
}

export function restoreRuffleSaves(
  entries: Record<string, string>,
  options?: { fromMovieUrl?: string; toMovieUrl?: string },
) {
  const mapped = remapSaveEntries(
    entries,
    options?.fromMovieUrl,
    options?.toMovieUrl,
  );
  for (const [key, value] of Object.entries(mapped)) {
    localStorage.setItem(key, value);
  }
}

export function clearRuffleSaves(gameId: string, movieUrl?: string | null) {
  const keys: string[] = [];

  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (!key) continue;
    if (keyMatchesGame(key, gameId, movieUrl)) {
      keys.push(key);
    }
  }

  for (const key of keys) {
    localStorage.removeItem(key);
  }
}

export function hasLiveRuffleSave(gameId: string, movieUrl?: string | null) {
  return Object.keys(collectRuffleSaves(gameId, movieUrl)).length > 0;
}

function slotLabel(slot: number) {
  if (slot === AUTOSAVE_SLOT) return "Quick save";
  return `Slot ${slot}`;
}

export async function listGameSaveSlots(gameId: string) {
  if (isTauri()) {
    return saveApi.listSlots(gameId);
  }

  const slots: GameSaveSlotInfo[] = [];
  for (const slot of [AUTOSAVE_SLOT, ...MANUAL_SAVE_SLOTS]) {
    const raw = localStorage.getItem(`flashvault:save-slot:${gameId}:${slot}`);
    if (!raw) continue;
    try {
      const snapshot = JSON.parse(raw) as GameSaveSnapshot;
      slots.push({
        slot: snapshot.slot,
        label: snapshot.label ?? slotLabel(snapshot.slot),
        savedAt: snapshot.savedAt,
        entryCount: Object.keys(snapshot.entries).length,
      });
    } catch {
      // ignore corrupt entries
    }
  }
  return slots.sort((a, b) => a.slot - b.slot);
}

export async function readGameSaveSlot(gameId: string, slot: number) {
  if (isTauri()) {
    return saveApi.readSlot(gameId, slot);
  }

  const raw = localStorage.getItem(`flashvault:save-slot:${gameId}:${slot}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as GameSaveSnapshot;
  } catch {
    return null;
  }
}

export async function writeGameSaveSlot(gameId: string, snapshot: GameSaveSnapshot) {
  if (isTauri()) {
    await saveApi.writeSlot(gameId, snapshot);
    return;
  }

  localStorage.setItem(
    `flashvault:save-slot:${gameId}:${snapshot.slot}`,
    JSON.stringify(snapshot),
  );
}

export async function deleteGameSaveSlot(gameId: string, slot: number) {
  if (isTauri()) {
    await saveApi.deleteSlot(gameId, slot);
    return;
  }

  localStorage.removeItem(`flashvault:save-slot:${gameId}:${slot}`);
}

export async function clearAllGameSaveSlots(
  gameId: string,
  movieUrl?: string | null,
) {
  if (isTauri()) {
    try {
      await saveApi.clearProgress(gameId);
    } catch {
      for (const slot of [AUTOSAVE_SLOT, ...MANUAL_SAVE_SLOTS]) {
        try {
          await saveApi.deleteSlot(gameId, slot);
        } catch {
          // slot may not exist
        }
      }
    }
  }

  // Always wipe live SharedObjects + web slot keys.
  clearRuffleSaves(gameId, movieUrl);
  for (const slot of [AUTOSAVE_SLOT, ...MANUAL_SAVE_SLOTS]) {
    localStorage.removeItem(`flashvault:save-slot:${gameId}:${slot}`);
  }
}

export function createSnapshot(
  gameId: string,
  slot: number,
  options?: { label?: string; movieUrl?: string | null },
): GameSaveSnapshot {
  const movieUrl = options?.movieUrl?.trim() || undefined;
  return {
    slot,
    label: options?.label ?? slotLabel(slot),
    savedAt: new Date().toISOString(),
    entries: collectRuffleSaves(gameId, movieUrl),
    movieUrl,
  };
}

/** Flush slot 0 without needing a RufflePlayer ref (safe on page leave). */
export async function flushAutosave(
  gameId: string,
  movieUrl?: string | null,
): Promise<boolean> {
  const snapshot = createSnapshot(gameId, AUTOSAVE_SLOT, { movieUrl });
  if (Object.keys(snapshot.entries).length === 0) return false;
  await writeGameSaveSlot(gameId, snapshot);
  return true;
}

export async function getLatestSaveSlot(gameId: string) {
  const slots = await listGameSaveSlots(gameId);
  if (slots.length === 0) return null;
  return slots.sort(
    (a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime(),
  )[0];
}

export function hasAnySaveData(
  slots: GameSaveSlotInfo[],
  gameId: string,
  movieUrl?: string | null,
) {
  return slots.length > 0 || hasLiveRuffleSave(gameId, movieUrl);
}
