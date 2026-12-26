import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6AD62] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-[#142B4A] text-white shadow-sm hover:bg-[#1E3E69] active:scale-[0.98]",
        gold:
          "bg-[#D6AD62] text-[#142B4A] shadow-sm hover:bg-[#E8CA8C] active:scale-[0.98]",
        outline:
          "border border-[#142B4A]/20 bg-white text-[#142B4A] hover:border-[#142B4A] hover:bg-[#F3F5F8]",
        secondary:
          "bg-[#F3F5F8] text-[#202936] hover:bg-[#E5E9EF]",
        ghost:
          "text-[#202936] hover:bg-[#F3F5F8]",
        whatsapp:
          "bg-[#16A34A] text-white shadow-sm hover:bg-[#15803D] active:scale-[0.98]",
        destructive:
          "bg-red-600 text-white hover:bg-red-700",
      },
      size: {
        default: "h-10 px-5 py-2",
        sm: "h-8.5 rounded-lg px-3.5 text-xs",
        lg: "h-12 rounded-xl px-7 text-base",
        icon: "h-10 w-10 rounded-xl",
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
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = "Button";

export { buttonVariants };
