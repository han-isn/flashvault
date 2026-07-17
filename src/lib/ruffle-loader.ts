declare global {
  interface Window {
    RufflePlayer?: {
      config?: Record<string, unknown>;
      newest?: () => {
        createPlayer: () => HTMLElement & {
          load: (options: {
            url: string;
            base?: string;
            allowScriptAccess?: boolean;
          }) => Promise<void>;
          reload?: () => Promise<void>;
        };
      };
    };
  }
}

const RUFFLE_PUBLIC_PATH = `${import.meta.env.BASE_URL}ruffle/`;

let loadPromise: Promise<void> | null = null;

/**
 * Mutate config in place. Never replace `window.RufflePlayer` — Ruffle installs
 * `newest()` on the object's prototype, and object-spread assignment drops it
 * (symptom: "Ruffle failed to initialize" on every play).
 */
function configureRuffle() {
  const api = (window.RufflePlayer ??= {});
  api.config = {
    ...api.config,
    publicPath: RUFFLE_PUBLIC_PATH,
    autoplay: "on",
    // Let users click through if autoplay is blocked — "hidden" looked like a black screen.
    unmuteOverlay: "visible",
    letterbox: "on",
    scale: "showAll",
    backgroundColor: "#000000",
    forceAlign: true,
  };
}

export function getRufflePublicPath() {
  return RUFFLE_PUBLIC_PATH;
}

function ruffleReady() {
  return typeof window.RufflePlayer?.newest === "function";
}

export function loadRuffle(): Promise<void> {
  // Prefer setting config before the script runs (official selfhosted pattern).
  configureRuffle();

  if (ruffleReady()) {
    return Promise.resolve();
  }

  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = new Promise<void>((resolve, reject) => {
    const finishOk = () => {
      configureRuffle();
      if (!ruffleReady()) {
        loadPromise = null;
        reject(new Error("Ruffle failed to initialize"));
        return;
      }
      resolve();
    };

    const finishErr = (message: string) => {
      loadPromise = null;
      reject(new Error(message));
    };

    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-ruffle="true"]',
    );
    if (existing) {
      // Script tag already present — if it finished earlier, `load` won't re-fire.
      if (ruffleReady()) {
        finishOk();
        return;
      }
      existing.addEventListener("load", () => finishOk(), { once: true });
      existing.addEventListener(
        "error",
        () => finishErr("Failed to load Ruffle runtime"),
        { once: true },
      );
      return;
    }

    const script = document.createElement("script");
    script.src = `${RUFFLE_PUBLIC_PATH}ruffle.js`;
    script.async = true;
    script.dataset.ruffle = "true";
    script.onload = () => finishOk();
    script.onerror = () => finishErr("Failed to load Ruffle runtime");
    document.head.appendChild(script);
  });

  return loadPromise;
}
