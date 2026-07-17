import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-[0.08em]",
  {
    variants: {
      variant: {
        default: "border-border-strong bg-elevated text-muted-foreground",
        online: "border-accent-cyan/20 bg-accent-cyan/10 text-accent-cyan",
        downloadable:
          "border-accent/20 bg-accent/10 text-accent",
        offline: "border-success/20 bg-success/10 text-success",
        imported: "border-warning/20 bg-warning/10 text-warning",
        broken: "border-destructive/20 bg-destructive/10 text-destructive",
        unavailable:
          "border-border-strong bg-white/5 text-subtle-foreground",
        provider:
          "border-border-strong bg-white/5 text-muted-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}
