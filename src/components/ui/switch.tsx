import * as SwitchPrimitive from "@radix-ui/react-switch";
import { cn } from "../../lib/utils";

interface Props { checked: boolean; onChange: (v: boolean) => void; className?: string; "aria-label"?: string }

/** shadcn/ui Switch on Radix. */
export function Switch({ checked, onChange, className, ...rest }: Props) {
  return (
    <SwitchPrimitive.Root
      checked={checked} onCheckedChange={onChange} aria-label={rest["aria-label"]}
      className={cn(
        "peer relative inline-flex h-6 w-10.5 shrink-0 cursor-pointer items-center rounded-full border border-transparent transition-colors duration-200",
        "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[color-mix(in_srgb,var(--accent)_30%,transparent)]",
        "bg-[var(--kbd-bg)] ring-1 ring-inset ring-[var(--border)] data-[state=checked]:bg-gradient-to-r data-[state=checked]:from-[var(--accent)] data-[state=checked]:to-[var(--accent-2)] data-[state=checked]:ring-0",
        className,
      )}
    >
      <SwitchPrimitive.Thumb className="pointer-events-none block h-4.5 w-4.5 translate-x-1 rounded-full bg-white shadow-md transition-transform duration-200 data-[state=checked]:translate-x-5" />
    </SwitchPrimitive.Root>
  );
}
