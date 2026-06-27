"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-mono text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E2426] cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-[#1E2426] text-white hover:bg-[#2d3638] active:bg-[#151a1c]",
        secondary:
          "bg-[#E8F8F9] text-[#1E2426] border border-[#D8D3CD] hover:bg-[#d4f0f2]",
        outline:
          "border border-[#1E2426] bg-transparent text-[#1E2426] hover:bg-[#1E2426] hover:text-white",
        ghost:
          "bg-transparent text-[#1E2426] hover:bg-[#F5F2EE]",
        destructive:
          "bg-[#C0392B] text-white hover:bg-[#a93226]",
        link:
          "bg-transparent text-[#1E2426] underline-offset-4 hover:underline p-0 h-auto",
      },
      size: {
        sm: "h-8 px-3 text-xs",
        default: "h-9 px-4",
        lg: "h-10 px-6",
        icon: "h-9 w-9",
        "icon-sm": "h-7 w-7",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
