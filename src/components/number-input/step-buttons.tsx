import { tv } from "../../utils/tv";

/** The − / + buttons of NumberInput and DurationInput. */
export const stepper = tv({
  slots: {
    group: "-mr-1.5 flex shrink-0 items-center gap-0.5",
    button: [
      "flex shrink-0 cursor-pointer items-center justify-center rounded-small text-muted select-none",
      // No double-tap zoom on quick taps, no iOS callout on a long press.
      "touch-manipulation [-webkit-touch-callout:none]",
      "transition-[background-color,color,transform] duration-(--cennge-duration-fast) ease-tactile motion-reduce:transition-none",
      "hover:bg-default-bg hover:text-foreground active:scale-90",
      "disabled:pointer-events-none disabled:opacity-35",
    ],
    icon: "size-3.5",
  },
  variants: {
    size: {
      // 24px+ targets: WCAG 2.2 target size, and usable with a thumb.
      sm: { button: "size-6" },
      md: { button: "size-7" },
      lg: { button: "size-8" },
    },
    sides: {
      // One big button at each end of the field, for a thumb.
      true: {
        button: [
          "bg-default-bg text-foreground hover:bg-default-highlight active:scale-[0.94]",
          "forced-colors:border forced-colors:border-[ButtonText]",
        ],
        icon: "size-5",
      },
    },
    radius: { none: {}, sm: {}, md: {}, lg: {}, full: {} },
  },
  compoundVariants: [
    // 44px on md (the touch target guideline), never under 32px.
    { sides: true, size: "sm", class: { button: "size-8", icon: "size-4" } },
    { sides: true, size: "md", class: { button: "size-11" } },
    { sides: true, size: "lg", class: { button: "size-13", icon: "size-6" } },
    // The field's corner, less the gap around the button, so the two curves run side by side.
    { sides: true, radius: "none", class: { button: "rounded-none" } },
    { sides: true, radius: "md", class: { button: "rounded-[calc(var(--radius-medium)-4px)]" } },
    { sides: true, radius: "lg", class: { button: "rounded-[calc(var(--radius-large)-4px)]" } },
    { sides: true, radius: "full", class: { button: "rounded-full" } },
  ],
});

export function StepIcon({ kind, className }: { kind: "plus" | "minus"; className: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
      <path d={kind === "plus" ? "M12 5v14M5 12h14" : "M5 12h14"} strokeLinecap="round" />
    </svg>
  );
}
