import * as React from "react";
import { tv } from "../../utils/tv";
import { useId } from "../../utils/use-id";
import { useCenngeDefaults } from "../../provider";
import type { CenngeColor, CenngeRadius, CenngeSize } from "../../types";
import { Button } from "../button";

export interface QuickAddItem {
  key: string;
  /** What the chip says, and what is announced once it is added: "250 ml". */
  label: string;
  /** A second, smaller line, read after the label: "Glass", "95 kcal". */
  description?: React.ReactNode;
  /** Shown before the label, swapped for a check once added. @default a plus */
  icon?: React.ReactNode;
  isDisabled?: boolean;
}

export type QuickAddLayout = "row" | "grid";

export interface QuickAddLabels {
  /** Announced after a tap, and shown beside Undo: given the item's label. */
  added: (label: string) => string;
  /** Announced after Undo. */
  undone: (label: string) => string;
  /** The Undo button's text. */
  undo: string;
  /** The Undo button's name for screen readers, so it says what it takes back. */
  undoItem: (label: string) => string;
}

export const defaultQuickAddLabels: QuickAddLabels = {
  added: (label) => `Added ${label}`,
  undone: (label) => `Removed ${label}`,
  undo: "Undo",
  undoItem: (label) => `Undo ${label}`,
};

type QuickAddSlots = "base" | "label" | "list" | "item" | "icon" | "text" | "description" | "status" | "undo";

const quickAdd = tv({
  slots: {
    base: "flex min-w-0 flex-col gap-2",
    label: "text-sm font-medium text-foreground",
    list: "outline-none",
    item: [
      "group relative inline-flex shrink-0 cursor-pointer touch-manipulation items-center gap-2 font-semibold select-none",
      "bg-default-bg text-default-text hover:bg-default-highlight",
      "outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring",
      // Tactile press, a short pulse for each entry logged, then the tint of the added state.
      "transition-[transform,scale,background-color,color] duration-(--cennge-duration-fast) ease-tactile motion-reduce:transition-none",
      "active:scale-[0.97] motion-safe:data-[pulse]:scale-[1.04]",
      "disabled:pointer-events-none disabled:opacity-(--cennge-disabled-opacity)",
      // The check says it in forced colours too; the outline keeps the chip's edge, which the tint drew.
      "forced-colors:border forced-colors:border-[ButtonText]",
    ],
    // The item's icon and the check share one cell, so the swap never moves the label.
    icon: "grid shrink-0 place-items-center *:[grid-area:1/1] [&_svg]:size-full",
    iconFace: [
      "flex size-full items-center justify-center",
      "transition-[transform,scale,opacity] duration-(--cennge-duration) ease-tactile motion-reduce:transition-none",
      "group-data-[added]:scale-50 group-data-[added]:opacity-0",
    ],
    check: [
      "flex size-full scale-50 items-center justify-center opacity-0",
      "transition-[transform,scale,opacity] duration-(--cennge-duration) ease-tactile motion-reduce:transition-none",
      "group-data-[added]:scale-100 group-data-[added]:opacity-100",
    ],
    text: "flex min-w-0 flex-col items-start leading-tight tabular-nums",
    description: "text-xs font-normal text-muted group-data-[added]:text-current",
    status: "flex min-h-8 items-center gap-2 text-sm text-muted",
    statusText: "min-w-0 truncate animate-cennge-fade-in motion-reduce:animate-none",
    undo: "animate-cennge-fade-in motion-reduce:animate-none",
  },
  variants: {
    layout: {
      // Padding inside the scroller leaves room for focus rings; the negative margin keeps the chips in line
      // with the content around. The scroll padding keeps a focused chip clear of the faded edges.
      row: {
        list: [
          "-m-1 flex snap-x snap-proximity gap-2 overflow-x-auto overscroll-x-contain p-1 scroll-px-6",
          // A thin bar for a mouse, none for a finger: the row scrolls under it anyway.
          "[scrollbar-color:var(--cennge-border)_transparent] [scrollbar-width:thin]",
          "pointer-coarse:[scrollbar-width:none] pointer-coarse:[&::-webkit-scrollbar]:hidden",
          // Content fades out at an edge while more of it hides behind that edge.
          "[--fade-start:0px] [--fade-end:0px] data-[more-start]:[--fade-start:1.5rem] data-[more-end]:[--fade-end:1.5rem]",
          "[mask-image:linear-gradient(to_right,transparent,#000_var(--fade-start),#000_calc(100%-var(--fade-end)),transparent)]",
          "rtl:[mask-image:linear-gradient(to_left,transparent,#000_var(--fade-start),#000_calc(100%-var(--fade-end)),transparent)]",
        ],
        item: "snap-start justify-center whitespace-nowrap",
      },
      grid: {
        list: "grid grid-cols-[repeat(auto-fill,minmax(min(10rem,100%),1fr))] gap-2",
        item: "w-full justify-start text-start",
        text: "[overflow-wrap:anywhere]",
      },
    },
    // On touch screens Undo is as tall as the chips it takes back, and tinted, since nothing hovers there.
    size: {
      sm: {
        item: "min-h-9 gap-1.5 px-3 py-1 text-xs",
        icon: "size-4",
        status: "text-xs pointer-coarse:min-h-9",
        undo: "pointer-coarse:h-9",
      },
      // 44px: the main control of a screen used with one thumb.
      md: {
        item: "min-h-11 px-4 py-1.5 text-sm",
        icon: "size-5",
        status: "pointer-coarse:min-h-11",
        undo: "text-sm pointer-coarse:h-11 pointer-coarse:px-4",
      },
      lg: {
        item: "min-h-14 gap-2.5 px-5 py-2 text-base",
        icon: "size-6",
        description: "text-sm",
        status: "pointer-coarse:min-h-11",
        undo: "text-sm pointer-coarse:h-11 pointer-coarse:px-4",
      },
    },
    radius: {
      none: { item: "rounded-none" },
      sm: { item: "rounded-small" },
      md: { item: "rounded-medium" },
      lg: { item: "rounded-large" },
      full: { item: "rounded-full" },
    },
    // Literal per colour so Tailwind finds them.
    color: {
      default: {
        item: "data-[added]:bg-default-highlight data-[added]:text-foreground",
        undo: "pointer-coarse:bg-default-bg",
      },
      primary: { item: "data-[added]:bg-primary-bg data-[added]:text-primary-text", undo: "pointer-coarse:bg-primary-bg" },
      secondary: {
        item: "data-[added]:bg-secondary-bg data-[added]:text-secondary-text",
        undo: "pointer-coarse:bg-secondary-bg",
      },
      success: { item: "data-[added]:bg-success-bg data-[added]:text-success-text", undo: "pointer-coarse:bg-success-bg" },
      warning: { item: "data-[added]:bg-warning-bg data-[added]:text-warning-text", undo: "pointer-coarse:bg-warning-bg" },
      danger: { item: "data-[added]:bg-danger-bg data-[added]:text-danger-text", undo: "pointer-coarse:bg-danger-bg" },
      info: { item: "data-[added]:bg-info-bg data-[added]:text-info-text", undo: "pointer-coarse:bg-info-bg" },
    },
  },
  compoundVariants: [
    // Larger type needs a wider cell, or two-word labels wrap.
    { layout: "grid", size: "lg", class: { list: "grid-cols-[repeat(auto-fill,minmax(min(12rem,100%),1fr))]" } },
  ],
  defaultVariants: { layout: "row", size: "md", radius: "md", color: "primary" },
});

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" aria-hidden="true">
      <path d="M12 5v14M5 12h14" strokeLinecap="round" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.75" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** What `useQuickAdd` gives the parts inside a QuickAdd. */
export interface QuickAddControls {
  /**
   * Logs an entry the way a chip tap does: `onAdd`, the announcement and Undo. For an amount entered behind a
   * `QuickAddAction`. No cooldown: a submitted amount is meant. A chip with the same key shows the check.
   */
  add: (item: QuickAddItem) => void;
}

interface QuickAddContextValue extends QuickAddControls {
  slots: ReturnType<typeof quickAdd>;
  isDisabled: boolean;
  classNames?: Partial<Record<QuickAddSlots, string>>;
}

const QuickAddContext = React.createContext<QuickAddContextValue | null>(null);

/** For a part inside QuickAdd's children, such as the form behind "Custom…": logs an entry through QuickAdd. */
export function useQuickAdd(): QuickAddControls {
  const context = React.useContext(QuickAddContext);
  if (!context) throw new Error("useQuickAdd must be used inside <QuickAdd>.");
  return { add: context.add };
}

export interface QuickAddProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children" | "onChange"> {
  /** The entries a tap logs, most used first. */
  items: readonly QuickAddItem[];
  /** Fires on a tap or Enter, at most once per item within `cooldown`. */
  onAdd: (item: QuickAddItem) => void;
  /** Offers Undo under the chips for `undoTimeout` after each add, and calls this with the item it takes back. */
  onUndo?: (item: QuickAddItem) => void;
  /** A row that scrolls sideways, or a grid that wraps. @default "row" */
  layout?: QuickAddLayout;
  /** Grid columns, all of equal width. @default as many as fit, each at least 10rem wide (12rem at size "lg") */
  columns?: number;
  /** Visible name of the group. Without it, pass `aria-label`. */
  label?: React.ReactNode;
  /** A second tap on the same item within this many ms is ignored: an accidental double tap. @default 800 */
  cooldown?: number;
  /**
   * How long Undo stays, in ms. It waits while the pointer is on it or keyboard focus is in the group, and
   * `Infinity` keeps it until the next add. @default 5000
   */
  undoTimeout?: number;
  /** Tint of a chip just added, and the colour of Undo. @default the provider's colour, else "primary" */
  color?: CenngeColor;
  /** @default "md" */
  size?: CenngeSize;
  /** @default "md" */
  radius?: CenngeRadius;
  /** Disables every chip, the actions and Undo. */
  isDisabled?: boolean;
  labels?: Partial<QuickAddLabels>;
  /** After the chips, inside the group: a `QuickAddAction` such as "Custom…". */
  children?: React.ReactNode;
  classNames?: Partial<Record<QuickAddSlots, string>>;
}

/** Long enough to see the check; never shorter than the cooldown, so an ignored tap still shows why. */
const FEEDBACK_MS = 1500;
/** The pulse grows for this long, then settles back over the same time. */
const PULSE_MS = 120;
/** The longest delay setTimeout takes; anything longer fires at once. */
const MAX_DELAY = 2 ** 31 - 1;

function delay(value: number | undefined, fallback: number) {
  return typeof value === "number" && value >= 0 && !Number.isNaN(value) ? Math.min(value, MAX_DELAY) : fallback;
}

const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

/**
 * One-tap logging of frequent entries: "250 ml", "Coffee", "Same as yesterday". A tap calls `onAdd`, the chip
 * shows a check, screen readers hear "Added 250 ml", and with `onUndo` an Undo button stays for a few seconds.
 */
export const QuickAdd = React.forwardRef<HTMLDivElement, QuickAddProps>(function QuickAdd(
  {
    items,
    onAdd,
    onUndo,
    layout = "row",
    columns,
    label,
    cooldown: cooldownProp,
    undoTimeout,
    color,
    size,
    radius,
    isDisabled = false,
    labels: labelsProp,
    children,
    className,
    classNames,
    style,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledBy,
    "aria-describedby": ariaDescribedBy,
    "aria-details": ariaDetails,
    ...rest
  },
  forwardedRef,
) {
  const defaults = useCenngeDefaults();
  const id = useId();
  const labels = { ...defaultQuickAddLabels, ...labelsProp };
  const tint = color ?? (defaults.color && defaults.color !== "default" ? defaults.color : "primary");
  const slots = quickAdd({
    layout,
    size: size ?? defaults.size ?? "md",
    radius: radius ?? defaults.radius ?? "md",
    color: tint,
  });
  const labelId = id ? `${id}-label` : undefined;
  const cooldown = delay(cooldownProp, 800);
  // Infinity: no timer at all.
  const undoMs = undoTimeout === Infinity ? null : delay(undoTimeout, 5000);

  const root = React.useRef<HTMLDivElement | null>(null);
  React.useImperativeHandle(forwardedRef, () => root.current as HTMLDivElement);
  const list = React.useRef<HTMLDivElement | null>(null);
  const status = React.useRef<HTMLDivElement | null>(null);
  const lastAdd = React.useRef(new Map<string, number>());
  const feedbackTimers = React.useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const pulseTimers = React.useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const undoTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pointerOnStatus = React.useRef(false);
  // Where focus goes once Undo has gone: the chip, found after the commit that may re-enable it.
  const restoreFocus = React.useRef<number | null>(null);
  const [added, setAdded] = React.useState<ReadonlySet<string>>(() => new Set());
  const [pending, setPending] = React.useState<QuickAddItem | null>(null);
  const [message, setMessage] = React.useState("");
  // The same words twice in a row are not read again: every other message ends in a no-break space.
  const flip = React.useRef(false);

  React.useEffect(() => {
    const feedback = feedbackTimers.current;
    const pulses = pulseTimers.current;
    return () => {
      for (const timer of feedback.values()) clearTimeout(timer);
      for (const timer of pulses.values()) clearTimeout(timer);
      clearTimeout(undoTimer.current);
    };
  }, []);

  const announce = (text: string) => {
    flip.current = !flip.current;
    setMessage(flip.current ? text : `${text}\u00a0`);
  };

  const setShown = (key: string, shown: boolean) =>
    setAdded((current) => {
      if (current.has(key) === shown) return current;
      const next = new Set(current);
      if (shown) next.add(key);
      else next.delete(key);
      return next;
    });

  const chips = () => Array.from(list.current?.querySelectorAll<HTMLButtonElement>("[data-quick-add-item]") ?? []);
  const chip = (key: string) => chips().find((node) => node.dataset.quickAddKey === key);

  /*
   * Undo comes after every chip in the Tab order, and someone hearing each chip read out takes longer than
   * the timeout to get there. So it waits while keyboard focus is anywhere in the group, as well as while the
   * pointer is on it. A mouse or a finger leaves focus on a chip without :focus-visible, which does not count.
   */
  const isHeld = () => {
    if (pointerOnStatus.current) return true;
    const active = document.activeElement as HTMLElement | null;
    if (!active || !root.current?.contains(active)) return false;
    return Boolean(status.current?.contains(active)) || isFocusVisible(active);
  };

  const armUndoTimer = () => {
    clearTimeout(undoTimer.current);
    if (undoMs !== null) undoTimer.current = setTimeout(() => setPending(null), undoMs);
  };

  const pulse = (key: string) => {
    const node = chip(key);
    if (!node) return;
    clearTimeout(pulseTimers.current.get(key));
    node.setAttribute("data-pulse", "");
    pulseTimers.current.set(
      key,
      setTimeout(() => node.removeAttribute("data-pulse"), PULSE_MS),
    );
  };

  const log = (item: QuickAddItem) => {
    if (isDisabled) return;
    lastAdd.current.set(item.key, Date.now());
    onAdd(item);
    announce(labels.added(item.label));

    // Every entry logged pulses, even while the check from the last one still shows: an ignored tap does not.
    pulse(item.key);
    setShown(item.key, true);
    clearTimeout(feedbackTimers.current.get(item.key));
    feedbackTimers.current.set(
      item.key,
      setTimeout(() => setShown(item.key, false), Math.min(Math.max(FEEDBACK_MS, cooldown), MAX_DELAY)),
    );
    if (onUndo) {
      setPending(item);
      if (isHeld()) clearTimeout(undoTimer.current);
      else armUndoTimer();
    }
  };

  const tap = (item: QuickAddItem) => {
    if (item.isDisabled) return;
    const now = Date.now();
    const last = lastAdd.current.get(item.key);
    // A clock set back since the last tap leaves `now` behind it: that is no double tap either.
    if (last !== undefined && now >= last && now - last < cooldown) return;
    log(item);
  };

  const closeUndo = () => {
    clearTimeout(undoTimer.current);
    // Focus on the Undo button, about to go, goes back to the chip it came from, not to the page.
    if (pending && status.current?.contains(document.activeElement)) {
      const index = items.findIndex((item) => item.key === pending.key);
      restoreFocus.current = index;
    }
    setPending(null);
  };

  const undo = (item: QuickAddItem) => {
    if (isDisabled) return;
    onUndo?.(item);
    announce(labels.undone(item.label));
    // Taken back, so a tap right away is meant: no cooldown, no check.
    lastAdd.current.delete(item.key);
    clearTimeout(feedbackTimers.current.get(item.key));
    setShown(item.key, false);
    closeUndo();
  };

  // After the commit, so a chip the app re-enabled in onUndo can take focus. A chip that has gone or stays
  // disabled hands it to the nearest one that can; an entry from a custom amount, to the last (its action).
  useIsomorphicLayoutEffect(() => {
    const index = restoreFocus.current;
    if (index === null || pending) return;
    restoreFocus.current = null;
    if (!list.current) return;
    const key = index >= 0 ? items[index]?.key : undefined;
    const all = chips();
    const own = key === undefined ? undefined : all.find((node) => node.dataset.quickAddKey === key);
    let next = own && !own.disabled ? own : undefined;
    if (!next) {
      const from = own ? all.indexOf(own) : index >= 0 ? index : all.length;
      next = all.slice(from).find((node) => !node.disabled) ?? all.slice(0, from).reverse().find((node) => !node.disabled);
    }
    (next ?? list.current).focus();
  }, [pending]);

  // Escape closes Undo. Dialogs and drawers listen for it on the document before React does, so this listens
  // on the window, earlier still, and keeps the Escape meant for Undo from closing them too.
  const closeUndoRef = React.useRef(closeUndo);
  closeUndoRef.current = closeUndo;
  React.useEffect(() => {
    if (!pending) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !status.current?.contains(event.target as Node | null)) return;
      event.preventDefault();
      event.stopPropagation();
      closeUndoRef.current();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [pending]);

  // Marks which edges of the row hide more chips. Written straight to the DOM: scrolling should not re-render.
  useIsomorphicLayoutEffect(() => {
    const node = list.current;
    if (!node || layout !== "row") return;
    const measure = () => {
      const start = Math.abs(node.scrollLeft); // negative in right-to-left layouts
      node.toggleAttribute("data-more-start", start > 1);
      node.toggleAttribute("data-more-end", start + node.clientWidth < node.scrollWidth - 1);
    };
    measure();
    node.addEventListener("scroll", measure, { passive: true });
    const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    const watchChildren = () => {
      resize?.disconnect();
      resize?.observe(node);
      for (const child of Array.from(node.children)) resize?.observe(child);
    };
    watchChildren();
    // A chip or an action mounted later changes the overflow without changing the row's own size.
    const mutations =
      typeof MutationObserver === "undefined"
        ? null
        : new MutationObserver(() => {
            watchChildren();
            measure();
          });
    mutations?.observe(node, { childList: true });
    return () => {
      node.removeEventListener("scroll", measure);
      resize?.disconnect();
      mutations?.disconnect();
      node.removeAttribute("data-more-start");
      node.removeAttribute("data-more-end");
    };
  }, [layout]);

  // Arrows move between chips as a shortcut; Tab still reaches each one.
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    // A held Enter repeats, and each repeat would click: one press logs one entry.
    if (event.key === "Enter" && event.repeat) {
      event.preventDefault();
      return;
    }
    const current = (event.target as HTMLElement).closest<HTMLElement>("[data-quick-add-item]");
    if (!current || !list.current) return;
    const enabled = chips().filter((node) => !node.disabled);
    const index = enabled.indexOf(current as HTMLButtonElement);
    if (index < 0) return;
    const rtl = getComputedStyle(list.current).direction === "rtl";
    let next: HTMLElement | undefined;
    switch (event.key) {
      case "ArrowRight":
        next = enabled[index + (rtl ? -1 : 1)];
        break;
      case "ArrowLeft":
        next = enabled[index + (rtl ? 1 : -1)];
        break;
      case "Home":
        next = enabled[0];
        break;
      case "End":
        next = enabled[enabled.length - 1];
        break;
      case "ArrowDown":
      case "ArrowUp":
        if (layout === "grid") next = verticalNeighbour(enabled, current, event.key === "ArrowDown");
        break;
    }
    if (!next) return;
    event.preventDefault();
    next.focus();
  };

  const context: QuickAddContextValue = { slots, isDisabled, classNames, add: log };

  return (
    <div
      ref={root}
      data-slot="quick-add"
      data-layout={layout}
      className={slots.base({ class: [className, classNames?.base] })}
      style={style}
      {...rest}
      onFocus={(event) => {
        rest.onFocus?.(event);
        if (isHeld()) clearTimeout(undoTimer.current);
      }}
      onBlur={(event) => {
        rest.onBlur?.(event);
        // Focus has left the group: Undo's time starts now.
        const into = event.relatedTarget as Node | null;
        if (pending && !root.current?.contains(into) && !pointerOnStatus.current) armUndoTimer();
      }}
    >
      {label ? (
        <span id={labelId} data-slot="quick-add-label" className={slots.label({ class: classNames?.label })}>
          {label}
        </span>
      ) : null}
      <div
        ref={list}
        role="group"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy ?? (label ? labelId : undefined)}
        aria-describedby={ariaDescribedBy}
        aria-details={ariaDetails}
        data-slot="quick-add-list"
        className={slots.list({ class: classNames?.list })}
        style={layout === "grid" && columns ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined}
        // Firefox puts a scrolling box in the Tab order of its own; every chip in it already is. Focus can also
        // land here when Undo goes and no chip can take it.
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        onFocus={(event) => {
          const target = (event.target as HTMLElement).closest<HTMLElement>("[data-quick-add-item]");
          // Keyboard focus only: a chip that moved under a pressed pointer would lose the click.
          if (layout === "row" && target && list.current && isFocusVisible(target)) revealChip(list.current, target);
        }}
      >
        {items.map((item) => {
          const isAdded = added.has(item.key);
          return (
            <button
              key={item.key}
              type="button"
              data-slot="quick-add-item"
              data-quick-add-item=""
              data-quick-add-key={item.key}
              data-added={isAdded || undefined}
              disabled={isDisabled || item.isDisabled}
              className={slots.item({ class: classNames?.item })}
              onClick={() => tap(item)}
            >
              <span aria-hidden="true" className={slots.icon({ class: classNames?.icon })}>
                <span className={slots.iconFace({ class: item.icon ? undefined : "text-muted" })}>
                  {item.icon ?? <PlusIcon />}
                </span>
                <span className={slots.check()}>
                  <CheckIcon />
                </span>
              </span>
              <span className={slots.text({ class: classNames?.text })}>
                <span>{item.label}</span>
                {/* A space for the button's name, "250 ml Glass"; the flex column does not draw it. */}
                {item.description ? " " : null}
                {item.description ? (
                  <span className={slots.description({ class: classNames?.description })}>{item.description}</span>
                ) : null}
              </span>
            </button>
          );
        })}
        <QuickAddContext.Provider value={context}>{children}</QuickAddContext.Provider>
      </div>
      {onUndo ? (
        <div
          ref={status}
          data-slot="quick-add-status"
          className={slots.status({ class: classNames?.status })}
          onPointerEnter={() => {
            pointerOnStatus.current = true;
            clearTimeout(undoTimer.current);
          }}
          onPointerLeave={() => {
            pointerOnStatus.current = false;
            if (pending && !isHeld()) armUndoTimer();
          }}
        >
          {pending ? (
            <>
              {/* For the eye: Undo's own name says the item, and the status region has said it was added. */}
              <span key={`text-${message}`} aria-hidden="true" className={slots.statusText()}>
                {labels.added(pending.label)}
              </span>
              <Button
                data-slot="quick-add-undo"
                size="sm"
                variant="light"
                color={tint}
                isDisabled={isDisabled}
                aria-label={labels.undoItem(pending.label)}
                className={slots.undo({ class: classNames?.undo })}
                onClick={() => undo(pending)}
              >
                {labels.undo}
              </Button>
            </>
          ) : null}
        </div>
      ) : null}
      <span role="status" className="sr-only">
        {message}
      </span>
    </div>
  );
});

function isFocusVisible(node: HTMLElement) {
  try {
    return node.matches(":focus-visible");
  } catch {
    return true; // an engine without :focus-visible
  }
}

/**
 * Scrolls a focused chip clear of the faded edges with room for its focus ring. Browsers scroll it only to the
 * edge, if at all, and the snap points would pull a plain scroll back: this lands on a snap point that shows it.
 */
function revealChip(list: HTMLElement, chip: HTMLElement) {
  const style = getComputedStyle(list);
  if (style.direction === "rtl") {
    chip.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    return;
  }
  const ring = 4;
  const padStart = parseFloat(style.scrollPaddingLeft) || 0;
  const padEnd = parseFloat(style.scrollPaddingRight) || 0;
  const box = list.getBoundingClientRect();
  const offset = (node: HTMLElement) => node.getBoundingClientRect().left - box.left + list.scrollLeft;
  const start = offset(chip);
  const end = start + chip.offsetWidth;
  const view = list.scrollLeft;
  const max = list.scrollWidth - list.clientWidth;
  let next: number | null = null;
  if (start - ring < view + padStart && view > 0) next = start - padStart;
  else if (end + ring > view + list.clientWidth - padEnd && view < max) {
    // The first snap point, a chip's start, from which this chip shows whole.
    const least = end + ring + padEnd - list.clientWidth;
    const chips = Array.from(list.querySelectorAll<HTMLElement>("[data-quick-add-item]"));
    next = chips.map((node) => offset(node) - padStart).find((point) => point >= least) ?? max;
  }
  if (next !== null) list.scrollTo({ left: Math.max(0, Math.min(max, next)), behavior: "instant" as ScrollBehavior });
}

/** The chip in the next or previous grid row nearest to this one's centre. */
function verticalNeighbour(chips: HTMLElement[], current: HTMLElement, down: boolean): HTMLElement | undefined {
  const from = current.getBoundingClientRect();
  const centre = from.left + from.width / 2;
  let best: HTMLElement | undefined;
  let bestScore = Infinity;
  for (const node of chips) {
    const box = node.getBoundingClientRect();
    const dy = down ? box.top - from.bottom : from.top - box.bottom;
    if (dy < -1) continue; // same row, or the wrong way
    const score = dy * 1000 + Math.abs(box.left + box.width / 2 - centre);
    if (score < bestScore) {
      bestScore = score;
      best = node;
    }
  }
  return best;
}

export interface QuickAddActionProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** @default a plus */
  icon?: React.ReactNode;
  isDisabled?: boolean;
}

/**
 * A chip that does something else than add: "Custom…", opening a field or a sheet. Put it in QuickAdd's
 * children; it takes the chips' size and shape and the arrow keys reach it. What it logs goes through
 * `useQuickAdd().add`, so it is announced and offered for Undo like a chip.
 */
export const QuickAddAction = React.forwardRef<HTMLButtonElement, QuickAddActionProps>(function QuickAddAction(
  { icon, isDisabled, disabled, className, children, type, ...rest },
  ref,
) {
  const context = React.useContext(QuickAddContext);
  const slots = context?.slots ?? quickAdd();
  return (
    <button
      ref={ref}
      type={type ?? "button"}
      data-slot="quick-add-action"
      data-quick-add-item=""
      disabled={isDisabled || disabled || context?.isDisabled}
      className={slots.item({ class: ["border border-dashed border-default-500/60 bg-transparent", context?.classNames?.item, className] })}
      {...rest}
    >
      <span aria-hidden="true" className={slots.icon({ class: context?.classNames?.icon })}>
        {/* Muted like the chips' own plus: the fallback should not be the loudest chip in the row. */}
        <span className={icon ? "flex size-full items-center justify-center" : "flex size-full items-center justify-center text-muted"}>
          {icon ?? <PlusIcon />}
        </span>
      </span>
      <span className={slots.text({ class: context?.classNames?.text })}>{children}</span>
    </button>
  );
});
