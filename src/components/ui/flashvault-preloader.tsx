import { FlashVaultWordmark } from "@/components/brand/flashvault-logo";
import { cn } from "@/lib/utils";

type FlashVaultPreloaderProps = {
  compact?: boolean;
  label?: string;
  className?: string;
};

export function FlashVaultPreloader({
  compact = false,
  label,
  className,
}: FlashVaultPreloaderProps) {
  return (
    <div className={cn("flex flex-col items-center gap-3", className)}>
      <FlashVaultWordmark className="text-muted-foreground" size={compact ? "sm" : "md"} />
      <div
        className={cn(
          "relative overflow-hidden rounded-full bg-white/[0.06]",
          compact ? "h-0.5 w-16" : "h-1 w-24",
        )}
      >
        <div className="flashvault-preloader-bar absolute inset-y-0 left-0 w-1/3 rounded-full bg-foreground/40" />
      </div>
      {label ? <p className="text-xs text-muted-foreground">{label}</p> : null}
    </div>
  );
}
