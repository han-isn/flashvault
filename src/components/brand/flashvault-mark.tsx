import { cn } from "@/lib/utils";

const GLYPH_PATH = "M11.25 9.75 22.75 16 11.25 22.25Z";

export type FlashVaultMarkProps = {
  className?: string;
  variant?: "glyph" | "app";
};

export function FlashVaultMark({ className, variant = "glyph" }: FlashVaultMarkProps) {
  if (variant === "app") {
    return (
      <svg
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn("shrink-0", className)}
        aria-hidden
      >
        <rect width="32" height="32" rx="7" fill="#0e1015" />
        <path d={GLYPH_PATH} fill="#f4f1ea" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0 text-current", className)}
      aria-hidden
    >
      <path d={GLYPH_PATH} fill="currentColor" />
    </svg>
  );
}
