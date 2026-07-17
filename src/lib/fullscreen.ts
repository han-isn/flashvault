import { getCurrentWindow } from "@tauri-apps/api/window";
import { isTauri } from "@/lib/env";

/** Toggle OS-level window fullscreen (reliable in Tauri; element FS often fails). */
export async function setAppFullscreen(enabled: boolean): Promise<void> {
  if (isTauri()) {
    await getCurrentWindow().setFullscreen(enabled);
    return;
  }

  if (enabled) {
    const root = document.documentElement;
    const request =
      root.requestFullscreen?.bind(root) ??
      (
        root as HTMLElement & {
          webkitRequestFullscreen?: () => Promise<void> | void;
        }
      ).webkitRequestFullscreen?.bind(root);
    if (request) await Promise.resolve(request());
    return;
  }

  if (document.fullscreenElement) {
    await document.exitFullscreen();
  }
}

export async function isAppFullscreen(): Promise<boolean> {
  if (isTauri()) {
    return getCurrentWindow().isFullscreen();
  }
  return Boolean(document.fullscreenElement);
}

export async function toggleAppFullscreen(): Promise<boolean> {
  const next = !(await isAppFullscreen());
  await setAppFullscreen(next);
  return next;
}
