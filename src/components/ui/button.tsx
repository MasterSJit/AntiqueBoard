import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "../../lib/utils";

const button = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg text-xs font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] active:scale-[.97] disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-gradient-to-br from-[var(--accent)] to-[var(--accent-2)] text-white shadow-[0_4px_14px_-4px_var(--accent)] hover:brightness-110",
        secondary: "bg-[var(--kbd-bg)] text-[var(--text)] ring-1 ring-inset ring-[var(--border)] hover:bg-[var(--row-hover)]",
        ghost: "text-[var(--muted)] hover:bg-[var(--kbd-bg)] hover:text-[var(--text)]",
      },
      size: { default: "h-8 px-3", sm: "h-7 px-2.5", icon: "h-8 w-8" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export function Button({ className, variant, size, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof button>) {
  return <button className={cn(button({ variant, size }), className)} {...props} />;
}
