import { FlashVaultMark } from "@/components/brand/flashvault-mark";
import { cn } from "@/lib/utils";

type FlashVaultWordmarkProps = {
  className?: string;
  size?: "sm" | "md" | "lg";
};

const wordSizes = {
  sm: "text-[13px]",
  md: "text-[15px]",
  lg: "text-[17px]",
};

export function FlashVaultWordmark({ className, size = "md" }: FlashVaultWordmarkProps) {
  return (
    <span
      className={cn(
        "font-display font-medium leading-none tracking-[-0.04em] text-foreground",
        wordSizes[size],
        className,
      )}
    >
      FlashVault
    </span>
  );
}

type FlashVaultLogoProps = {
  size?: "sm" | "md" | "lg";
  showMark?: boolean;
  className?: string;
};

export function FlashVaultLogo({
  size = "md",
  showMark = true,
  className,
}: FlashVaultLogoProps) {
  const markSize =
    size === "lg" ? "h-[18px] w-[18px]" : size === "sm" ? "h-3 w-3" : "h-4 w-4";

  return (
    <div className={cn("inline-flex items-center gap-1.5", className)}>
      {showMark ? <FlashVaultMark className={cn(markSize, "text-foreground")} /> : null}
      <FlashVaultWordmark size={size} />
    </div>
  );
}
