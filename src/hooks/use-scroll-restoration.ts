import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

export function useScrollRestoration(containerSelector = "[data-app-main]") {
  const { pathname } = useLocation();
  const previousPath = useRef(pathname);

  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;

    const container = document.querySelector(containerSelector);
    if (container instanceof HTMLElement) {
      container.scrollTo({ top: 0, left: 0 });
    }
  }, [pathname, containerSelector]);
}
