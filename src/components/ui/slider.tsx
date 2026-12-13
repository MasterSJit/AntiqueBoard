import * as SliderPrimitive from "@radix-ui/react-slider";
import { cn } from "../../lib/utils";

interface Props {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  className?: string;
  "aria-label"?: string;
}

/** shadcn/ui Slider on Radix, themed with the card's accent gradient. */
export function Slider({ value, min, max, step = 1, onChange, className, ...rest }: Props) {
  return (
    <SliderPrimitive.Root
      value={[value]} min={min} max={max} step={step}
      onValueChange={([v]) => onChange(v)}
      className={cn("group relative flex h-6 w-full touch-none select-none items-center", className)}
    >
      <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-[var(--kbd-bg)] ring-1 ring-inset ring-[var(--border)]">
        <SliderPrimitive.Range className="absolute h-full rounded-full bg-gradient-to-r from-[var(--accent)] to-[var(--accent-2)]" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb
        aria-label={rest["aria-label"]}
        className="block h-4.5 w-4.5 rounded-full border-2 border-[var(--accent)] bg-white shadow-[0_2px_8px_rgba(99,102,241,.45)] transition-transform duration-150 hover:scale-110 focus-visible:scale-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[color-mix(in_srgb,var(--accent)_30%,transparent)] active:scale-95"
      />
    </SliderPrimitive.Root>
  );
}
