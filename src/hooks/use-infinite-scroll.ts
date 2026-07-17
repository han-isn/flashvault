import { useEffect, useRef } from "react";

type UseInfiniteScrollOptions = {
  enabled: boolean;
  loading: boolean;
  onLoadMore: () => void;
  /** Distance from bottom (px) of the scroll root before loading. */
  rootMargin?: string;
};

/**
 * Observes a sentinel element; fires `onLoadMore` when it enters the
 * scrollable app main area (or viewport).
 */
export function useInfiniteScroll({
  enabled,
  loading,
  onLoadMore,
  rootMargin = "320px",
}: UseInfiniteScrollOptions) {
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const root =
      document.querySelector<HTMLElement>("[data-app-main]") ?? null;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry?.isIntersecting || loading) return;
        onLoadMore();
      },
      { root, rootMargin, threshold: 0 },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [enabled, loading, onLoadMore, rootMargin]);

  return sentinelRef;
}
