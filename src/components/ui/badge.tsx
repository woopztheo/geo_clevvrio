import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 font-mono text-xs font-medium px-2 py-0.5 rounded leading-none",
  {
    variants: {
      variant: {
        default: "bg-[#1E2426] text-white",
        secondary: "bg-[#E8F8F9] text-[#1E2426]",
        outline: "border border-[#D8D3CD] text-[#1E2426]",
        muted: "bg-[#F5F2EE] text-[#6E7775]",
        success: "bg-[#D4EDDA] text-[#1A7F5A]",
        warning: "bg-[#FFF3CD] text-[#B05E00]",
        destructive: "bg-[#F8D7DA] text-[#C0392B]",
        info: "bg-[#E8F8F9] text-[#0B6E88]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
