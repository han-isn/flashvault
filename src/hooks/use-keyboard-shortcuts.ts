import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useVaultStore } from "@/stores/vault-store";

const NAV_SHORTCUTS: Record<string, string> = {
  "1": "/",
  "2": "/discover",
  "3": "/downloads",
  "4": "/settings",
};

function isTypingTarget(target: EventTarget | null) {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}

export function useKeyboardShortcuts() {
  const navigate = useNavigate();
  const location = useLocation();
  const setSearchQuery = useVaultStore((state) => state.setSearchQuery);
  const setImportDialogOpen = useVaultStore((state) => state.setImportDialogOpen);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Player owns its own Esc / F shortcuts — don't steal them.
      if (location.pathname.startsWith("/player")) return;
      if (isTypingTarget(event.target)) return;

      const isMeta = event.metaKey || event.ctrlKey;

      if (isMeta && event.key.toLowerCase() === "k") {
        event.preventDefault();
        const input = document.querySelector<HTMLInputElement>(
          '[data-search-input="true"]',
        );
        input?.focus();
        input?.select();
        return;
      }

      if (isMeta && event.key.toLowerCase() === "i") {
        event.preventDefault();
        setImportDialogOpen(true);
        return;
      }

      if (isMeta && NAV_SHORTCUTS[event.key]) {
        event.preventDefault();
        navigate(NAV_SHORTCUTS[event.key]);
        return;
      }

      if (event.key === "Escape") {
        setSearchQuery("");
        const input = document.querySelector<HTMLInputElement>(
          '[data-search-input="true"]',
        );
        input?.blur();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [location.pathname, navigate, setImportDialogOpen, setSearchQuery]);
}
