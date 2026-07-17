import { cn } from "@/lib/utils";

type GameCardSkeletonProps = {
  count?: number;
  className?: string;
};

export function GameCardSkeleton({ count = 10, className }: GameCardSkeletonProps) {
  return (
    <div className={cn("space-y-4", className)}>
      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-subtle-foreground">
        Loading catalog…
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
        {Array.from({ length: count }).map((_, index) => (
          <div
            key={index}
            className="overflow-hidden rounded-lg border border-border-subtle bg-card"
          >
            <div className="relative aspect-[3/4] overflow-hidden bg-card">
              <div className="flashvault-preloader-bar absolute inset-y-[48%] left-0 h-0.5 w-1/3 rounded-full" />
            </div>
            <div className="space-y-2 p-3">
              <div className="h-3 w-2/3 rounded bg-white/[0.05]" />
              <div className="h-2 w-1/3 rounded bg-white/[0.03]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
