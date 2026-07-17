import { useLocation } from "react-router-dom";

const titles: Record<string, string> = {
  "/": "Library",
  "/discover": "Discover",
  "/downloads": "Downloads",
  "/settings": "Settings",
};

export function usePageTitle() {
  const { pathname } = useLocation();

  if (pathname.startsWith("/game/")) return "Game";
  if (pathname.startsWith("/player/")) return "Projector";

  return titles[pathname] ?? "FlashVault";
}
