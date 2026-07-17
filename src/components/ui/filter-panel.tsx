import { cn } from "@/lib/utils";

export function FilterPanel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border border-border-subtle bg-panel/40 p-1.5",
        className,
      )}
    >
      <div className="scrollbar-none flex flex-wrap gap-1">{children}</div>
    </div>
  );
}

export function PageMeta({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p className={cn("text-[13px] text-subtle-foreground", className)}>{children}</p>
  );
}
