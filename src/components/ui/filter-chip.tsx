import { cn } from "@/lib/utils";

type ChipProps = {
  active: boolean;
  onClick: () => void;
  label: string;
  className?: string;
};

const chipFocus =
  "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-border-strong";

export function FilterChip({ active, onClick, label, className }: ChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        chipFocus,
        "shrink-0 rounded-full border px-3 py-1.5 text-[12px] transition-colors",
        active
          ? "border-border-strong bg-white/[0.05] text-foreground"
          : "border-transparent text-muted-foreground hover:border-border-subtle hover:bg-white/[0.03] hover:text-foreground",
        className,
      )}
    >
      {label}
    </button>
  );
}

export function SortChip({ active, onClick, label, className }: ChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        chipFocus,
        "rounded-lg px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] transition",
        active ? "text-foreground" : "text-subtle-foreground hover:text-foreground",
        className,
      )}
    >
      {label}
    </button>
  );
}

export const linkCardClass =
  "group rounded-lg border border-border-subtle bg-panel p-4 transition-colors hover:border-border-strong hover:bg-elevated focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-border-strong";
