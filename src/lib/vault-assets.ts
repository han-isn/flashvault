import { convertFileSrc } from "@tauri-apps/api/core";
import { isTauri } from "@/lib/env";
import type { Game } from "@/types";

function usableLocalPath(localFilePath?: string) {
  const trimmed = localFilePath?.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("~/") || trimmed.includes("://")) return null;
  if (trimmed.startsWith("/") || /^[A-Za-z]:[\\/]/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

/** Directory URL for relative asset loads inside the SWF (images, other SWFs). */
export function directoryFromUrl(url: string | undefined | null) {
  const raw = url?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    const path = parsed.pathname;
    const slash = path.lastIndexOf("/");
    parsed.pathname = slash >= 0 ? `${path.slice(0, slash + 1)}` : "/";
    parsed.search = "";
    parsed.hash = "";
    return parsed.toString();
  } catch {
    return null;
  }
}

export function resolvePlayableUrl(
  localFilePath?: string,
  playableUrl?: string,
  options?: { preferRemote?: boolean },
) {
  const remote = playableUrl?.trim() || null;
  const local = usableLocalPath(localFilePath);
  // Flashpoint titles often need the original host for relative assets / cookies.
  if (options?.preferRemote && remote) {
    return remote;
  }
  // Prefer local cache when present (offline + faster). Remote is the fallback.
  if (local && isTauri()) {
    return convertFileSrc(local);
  }
  return remote;
}

/**
 * Ruffle `base` for relative loads. Prefer the original remote SWF directory
 * (Flashpoint titles often pull sibling assets from the publisher CDN).
 */
export function resolveSwfLoadBase(
  localFilePath: string | undefined,
  gameId: string,
  playableUrl?: string,
) {
  const remoteBase = directoryFromUrl(playableUrl);
  if (remoteBase) return remoteBase;

  const local = usableLocalPath(localFilePath);
  if (local && isTauri()) {
    const normalized = local.replace(/\\/g, "/");
    const slash = normalized.lastIndexOf("/");
    const dir = slash >= 0 ? normalized.slice(0, slash + 1) : normalized;
    return convertFileSrc(dir);
  }

  return `https://flashvault.local/games/${gameId}/`;
}

export function resolveCoverUrl(game: Pick<Game, "coverUrl" | "localCoverPath">) {
  if (game.localCoverPath && isTauri()) {
    return convertFileSrc(game.localCoverPath);
  }
  return game.coverUrl ?? null;
}
