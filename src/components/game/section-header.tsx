import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

type SectionHeaderProps = {
  title: string;
  actionLabel?: string;
  actionTo?: string;
  className?: string;
  size?: "sm" | "md";
};

export function SectionHeader({
  title,
  actionLabel,
  actionTo,
  className,
  size = "sm",
}: SectionHeaderProps) {
  return (
    <div className={cn("mb-3 flex items-end justify-between gap-4", className)}>
      <h2
        className={cn(
          "flex items-center gap-2.5 font-display font-semibold tracking-tight text-foreground",
          size === "md" ? "text-base" : "text-[13px]",
        )}
      >
        <span
          aria-hidden
          className="inline-block h-3.5 w-[3px] rounded-full bg-accent/70"
        />
        {title}
      </h2>
      {actionLabel && actionTo ? (
        <Link
          to={actionTo}
          className="flashvault-focus group inline-flex items-center gap-0.5 rounded text-[12px] text-subtle-foreground transition-colors hover:text-foreground"
        >
          {actionLabel}
          <ChevronRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
        </Link>
      ) : null}
    </div>
  );
}
