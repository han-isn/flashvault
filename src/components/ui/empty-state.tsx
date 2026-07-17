import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
  compact?: boolean;
};

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center",
        compact ? "min-h-[140px] px-5 py-6" : "min-h-[220px] px-6 py-10",
        className,
      )}
    >
      <Icon
        className={cn(
          "mb-3 text-muted-foreground",
          compact ? "h-4 w-4" : "h-5 w-5",
        )}
        strokeWidth={1.5}
      />
      <h3
        className={cn(
          "text-balance font-medium",
          compact ? "text-sm" : "text-base",
        )}
      >
        {title}
      </h3>
      <p
        className={cn(
          "mt-1.5 max-w-sm text-pretty text-muted-foreground",
          compact ? "text-xs leading-relaxed" : "text-sm leading-relaxed",
        )}
      >
        {description}
      </p>
      {action ? <div className={cn(compact ? "mt-3" : "mt-4")}>{action}</div> : null}
    </div>
  );
}
