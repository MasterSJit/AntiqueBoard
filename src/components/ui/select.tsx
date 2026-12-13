import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { createContext, useContext } from "react";
import { cn } from "../../lib/utils";

/** The dropdown renders in a portal; this keeps it inside the card so it inherits the theme variables. */
export const PortalContainer = createContext<HTMLElement | null>(null);

export interface SelectOption { value: string; label: string }

interface Props { value: string; options: SelectOption[]; onChange: (v: string) => void; className?: string; "aria-label"?: string }

/** shadcn/ui Select on Radix. */
export function Select({ value, options, onChange, className, ...rest }: Props) {
  const container = useContext(PortalContainer);
  return (
    <SelectPrimitive.Root value={value} onValueChange={onChange}>
      <SelectPrimitive.Trigger
        aria-label={rest["aria-label"]}
        className={cn(
          "inline-flex h-8 min-w-30 items-center justify-between gap-2 rounded-lg bg-[var(--kbd-bg)] px-3 text-xs font-medium text-[var(--text)] ring-1 ring-inset ring-[var(--border)] transition-colors",
          "hover:bg-[color-mix(in_srgb,var(--kbd-bg)_70%,var(--accent)_12%)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] data-[state=open]:ring-[var(--accent)]",
          className,
        )}
      >
        <SelectPrimitive.Value />
        <SelectPrimitive.Icon><ChevronDown size={14} className="text-[var(--muted)]" /></SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal container={container ?? undefined}>
        <SelectPrimitive.Content
          position="popper" sideOffset={6} collisionPadding={8}
          className="cz-select z-50 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-1 text-[var(--text)] shadow-[0_16px_40px_-8px_rgba(0,0,0,.55)]"
        >
          <SelectPrimitive.Viewport className="max-h-60">
            {options.map((o) => (
              <SelectPrimitive.Item
                key={o.value} value={o.value}
                className="relative flex cursor-pointer select-none items-center rounded-lg py-1.5 pl-7 pr-3 text-xs outline-none data-[highlighted]:bg-[var(--row-sel)] data-[state=checked]:font-semibold"
              >
                <SelectPrimitive.ItemIndicator className="absolute left-2 inline-flex"><Check size={13} className="text-[var(--accent)]" /></SelectPrimitive.ItemIndicator>
                <SelectPrimitive.ItemText>{o.label}</SelectPrimitive.ItemText>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
