import * as ToggleGroupPrimitive from "@radix-ui/react-toggle-group";
import type { ReactNode } from "react";
import { cn } from "../../lib/utils";

export interface Option<T extends string> { value: T; label: ReactNode }

interface Props<T extends string> {
  value: T | null;
  options: Option<T>[];
  onChange: (v: T) => void;
  className?: string;
  itemClassName?: string;
}

/** shadcn/ui ToggleGroup used as a segmented control. Re-clicking the active item keeps it selected. */
export function ToggleGroup<T extends string>({ value, options, onChange, className, itemClassName }: Props<T>) {
  return (
    <ToggleGroupPrimitive.Root
      type="single" value={value ?? ""} onValueChange={(v) => v && onChange(v as T)}
      className={cn("grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-[var(--kbd-bg)] p-1 ring-1 ring-inset ring-[var(--border)]", className)}
    >
      {options.map((o) => (
        <ToggleGroupPrimitive.Item
          key={o.value} value={o.value}
          className={cn(
            "flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-[var(--muted)] transition-all duration-150",
            "hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]",
            "data-[state=on]:bg-[var(--surface)] data-[state=on]:text-[var(--text)] data-[state=on]:shadow-[0_1px_3px_rgba(0,0,0,.3),0_0_0_1px_var(--border)]",
            itemClassName,
          )}
        >
          {o.label}
        </ToggleGroupPrimitive.Item>
      ))}
    </ToggleGroupPrimitive.Root>
  );
}
