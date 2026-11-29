import * as React from "react";
import { useCenngeDefaults } from "../../provider";
import { cn } from "../../utils/cn";
import { tv } from "../../utils/tv";
import { useId } from "../../utils/use-id";
import type { CenngeColor } from "../../types";
import { Button } from "../button";
import { formatTimerTime, speakDuration } from "./format";
import { useTimer, type TimerControls, type UseTimerOptions } from "./use-timer";

// useLayoutEffect warns during SSR on React 17/18; it only matters in the browser anyway.
const useIsomorphicLayoutEffect = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

export type TimerSize = "sm" | "md" | "lg";

export interface TimerLabels {
  /** Names a countdown for screen readers when there is no `label`. */
  countdown: string;
  /** Names a stopwatch for screen readers when there is no `label`. */
  stopwatch: string;
  start: string;
  pause: string;
  resume: string;
  /** The main button once a countdown has ended. */
  restart: string;
  reset: string;
  /** The + button's name, with the amount in words: "Add 15 seconds". Keep the number in it: it is on the button. */
  add: (amount: string) => string;
  /** The − button's name: "Subtract 15 seconds". */
  subtract: (amount: string) => string;
  /** What a countdown says it shows, the time in words: "1 minute, 30 seconds left". */
  remaining: (time: string) => string;
  /** What a stopwatch says it shows. */
  elapsed: (time: string) => string;
  /** Added after the time while paused. */
  paused: string;
  /** What the timer reads once a countdown has ended. */
  finished: string;
  /**
   * Said once, politely, when a countdown with a `label` or `aria-label` ends, so it is clear which one
   * did: "Rest: Time's up". A timer with neither says `finished` alone.
   */
  finishedAnnouncement: (name: string, finished: string) => string;
  /** Names the group of buttons after the timer: "Rest controls". */
  controls: (name: string) => string;
}

export const defaultTimerLabels: TimerLabels = {
  countdown: "Timer",
  stopwatch: "Stopwatch",
  start: "Start",
  pause: "Pause",
  resume: "Resume",
  restart: "Restart",
  reset: "Reset",
  add: (amount) => `Add ${amount}`,
  subtract: (amount) => `Subtract ${amount}`,
  remaining: (time) => `${time} left`,
  elapsed: (time) => time,
  paused: "paused",
  finished: "Time's up",
  finishedAnnouncement: (name, finished) => `${name}: ${finished}`,
  controls: (name) => `${name} controls`,
};

type TimerSlots = "base" | "display" | "ring" | "digits" | "label" | "controls" | "button";

export interface TimerProps extends UseTimerOptions {
  /**
   * A timer from `useTimer`, when something else (a bottom bar, the next set's form) needs its time or its
   * controls too. The timer's own options are then ignored.
   */
  timer?: TimerControls;
  /** A visible name under the time, "Rest" or "Plank"; also names the timer for screen readers. */
  label?: React.ReactNode;
  /** Names the timer for screen readers when there is no `label`. @default "Timer" or "Stopwatch" */
  "aria-label"?: string;
  /** Seconds the − and + buttons take off and add, on a countdown; `null` hides them. @default 15 */
  adjustStep?: number | null;
  /** A countdown shows the time left as a draining ring; this shows the digits alone. */
  hideRing?: boolean;
  /** Shows only the time: for a timer you drive from your own buttons, or `useTimer`'s. */
  hideControls?: boolean;
  /** @default the provider's size, else "md" */
  size?: TimerSize;
  /** The ring and the main button. @default "primary" */
  color?: CenngeColor;
  /** @default the provider's locale, else "en-US" */
  locale?: string;
  /** Every word the timer says or shows, for another language. */
  labels?: Partial<TimerLabels>;
  className?: string;
  classNames?: Partial<Record<TimerSlots, string>>;
}

const timer = tv({
  slots: {
    base: "inline-flex max-w-full flex-col items-center gap-4",
    display: "relative grid shrink-0 place-items-center",
    ring: "col-start-1 row-start-1 overflow-visible",
    center: "col-start-1 row-start-1 flex flex-col items-center",
    digits:
      "grid leading-none font-semibold tracking-tight text-foreground tabular-nums transition-colors duration-(--cennge-duration) ease-tactile motion-reduce:transition-none",
    label: "mt-1.5 text-muted",
    controls: "flex max-w-full flex-col items-center gap-4",
    row: "flex max-w-full items-center justify-center gap-3",
    button: "",
  },
  variants: {
    size: {
      sm: {
        label: "text-xs",
        controls: "gap-2",
        row: "gap-2",
        digits: "text-3xl",
      },
      md: { label: "text-sm", digits: "text-5xl" },
      lg: { label: "text-base", digits: "text-6xl" },
    },
    status: {
      idle: {},
      running: {},
      paused: { digits: "text-muted" },
      finished: { digits: "motion-safe:animate-cennge-pop-in" },
    },
    color: { default: {}, primary: {}, secondary: {}, success: {}, warning: {}, danger: {}, info: {} },
  },
  // Once a countdown ends its digits take the timer's colour, the ring's and the main button's.
  compoundVariants: [
    { status: "finished", color: "primary", class: { digits: "text-primary-text" } },
    { status: "finished", color: "secondary", class: { digits: "text-secondary-text" } },
    { status: "finished", color: "success", class: { digits: "text-success-text" } },
    { status: "finished", color: "warning", class: { digits: "text-warning-text" } },
    { status: "finished", color: "danger", class: { digits: "text-danger-text" } },
    { status: "finished", color: "info", class: { digits: "text-info-text" } },
  ],
});

// The ring's size, its stroke and the digits' largest size inside it, in pixels.
const ringSizes: Record<TimerSize, { box: number; stroke: number; font: number }> = {
  sm: { box: 136, stroke: 8, font: 30 },
  md: { box: 192, stroke: 10, font: 48 },
  lg: { box: 240, stroke: 12, font: 60 },
};

/** How wide a clock text is in ems: tabular digits are all one width, the signs between them narrower. */
const emWidth = (text: string) => Array.from(text).reduce((width, char) => width + (/\p{Nd}/u.test(char) ? 0.6 : 0.3), 0);

const ringColor = (color: CenngeColor) => (color === "default" ? "var(--cennge-default-500)" : `var(--cennge-${color})`);

const prefersReducedMotion = (node: Element) =>
  Boolean(node.closest('[data-cennge-motion="reduce"]')) ||
  (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

function Icon({ kind }: { kind: "play" | "pause" | "restart" | "reset" }) {
  return (
    <svg viewBox="0 0 24 24" className="size-[1.15em] shrink-0" aria-hidden="true">
      {kind === "play" ? (
        <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" fill="currentColor" />
      ) : kind === "pause" ? (
        <path
          d="M7 5h3.2v14H7zM13.8 5H17v14h-3.2z"
          fill="currentColor"
          strokeLinejoin="round"
          stroke="currentColor"
          strokeWidth="1"
        />
      ) : (
        <path
          d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4v4h4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

function Sign({ kind }: { kind: "plus" | "minus" }) {
  return (
    <svg viewBox="0 0 24 24" className="size-[0.85em] shrink-0" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
      <path d={kind === "plus" ? "M12 5v14M5 12h14" : "M5 12h14"} strokeLinecap="round" />
    </svg>
  );
}

/**
 * A countdown or a stopwatch with its controls: the rest timer between sets, a plank, a run. The time
 * shows as large digits that keep their width while counting, a countdown inside a ring that drains.
 * Pass `timer` from `useTimer` to drive it from elsewhere; save `state` to keep it running across a reload.
 */
export const Timer = React.forwardRef<HTMLDivElement, TimerProps>(function Timer(props, ref) {
  const defaults = useCenngeDefaults();
  const {
    timer: timerProp,
    label,
    "aria-label": ariaLabel,
    adjustStep = 15,
    hideRing = false,
    hideControls = false,
    size = defaults.size ?? "md",
    color = defaults.color && defaults.color !== "default" ? defaults.color : "primary",
    locale = defaults.locale ?? "en-US",
    labels: labelsProp,
    className,
    classNames,
    ...options
  } = props;
  const labels = { ...defaultTimerLabels, ...labelsProp };
  // The hook always runs (hooks cannot be skipped); with a timer handed in, its own stays idle.
  const own = useTimer(timerProp ? { mode: timerProp.mode } : options);
  const t = timerProp ?? own;
  const isCountdown = t.mode === "countdown";
  const tenths = !isCountdown && t.precision === "tenths";
  const id = useId();
  const labelId = id ? `${id}-label` : undefined;
  const hasLabel = label !== undefined && label !== null;
  // The timer's name in words, for its buttons and its announcement; a label that is not text falls
  // back to `aria-label` or the default name.
  const textLabel = typeof label === "string" || typeof label === "number" ? String(label) : undefined;
  const ownName = textLabel ?? ariaLabel;
  const name = ownName ?? (isCountdown ? labels.countdown : labels.stopwatch);

  // A countdown shows whole seconds left (0:01 until it ends), a stopwatch what it has counted.
  const shown = isCountdown ? Math.ceil((t.remaining ?? 0) - 1e-6) : t.elapsed;
  const text = formatTimerTime(shown, { locale, tenths });
  // An invisible copy of the widest text the timer will show holds the width: a countdown's own length,
  // a stopwatch's first hour; past them it grows once, never back and forth.
  const widest = formatTimerTime(Math.max(shown, isCountdown ? (t.duration ?? 0) : 599.9), { locale, tenths });
  const spoken =
    t.status === "finished"
      ? labels.finished
      : (isCountdown ? labels.remaining : labels.elapsed)(speakDuration(isCountdown ? shown : Math.floor(t.elapsed), locale)) +
        (t.status === "paused" ? `, ${labels.paused}` : "");

  const styles = timer({ size, status: t.status, color });
  const showRing = isCountdown && !hideRing;
  const ring = ringSizes[size];
  const radius = (ring.box - ring.stroke) / 2;
  const length = 2 * Math.PI * radius;
  const fraction = isCountdown && t.duration ? Math.min(1, (t.remaining ?? 0) / t.duration) : 0;
  // Inside the ring the label keeps to the width of the ring's opening just under the digits.
  const labelWidth = showRing ? Math.round((ring.box - 2 * ring.stroke) * 0.7) : undefined;
  const fontSize = showRing ? Math.min(ring.font, ((ring.box - 2 * ring.stroke) * 0.78) / emWidth(widest)) : undefined;

  // While running, the ring drains smoothly on the compositor's clock rather than once per second.
  const indicatorRef = React.useRef<SVGCircleElement>(null);
  const { status, state } = t;
  useIsomorphicLayoutEffect(() => {
    const circle = indicatorRef.current;
    if (!circle || status !== "running" || typeof circle.animate !== "function" || prefersReducedMotion(circle)) return;
    if (!t.duration || state.startedAt === null) return;
    const left = Math.max(0, t.duration - (state.elapsed + Math.max(0, Date.now() - state.startedAt) / 1000));
    const animation = circle.animate(
      [{ strokeDashoffset: `${length * (1 - left / t.duration)}` }, { strokeDashoffset: `${length}` }],
      { duration: left * 1000, easing: "linear", fill: "forwards" },
    );
    return () => animation.cancel();
  }, [status, state.startedAt, state.elapsed, t.duration, length, showRing]);

  // "Time's up", said once when it happens; a timer that was already done when it mounted says nothing.
  const [announcement, setAnnouncement] = React.useState("");
  const previousStatus = React.useRef(status);
  React.useEffect(() => {
    if (previousStatus.current === status) return;
    previousStatus.current = status;
    setAnnouncement(
      status === "finished" ? (ownName ? labels.finishedAnnouncement(ownName, labels.finished) : labels.finished) : "",
    );
    // Said when the status changes, in the words of that moment; new words later say nothing.
  }, [status]);

  const step = typeof adjustStep === "number" && Number.isFinite(adjustStep) && adjustStep > 0 ? adjustStep : null;
  const showAdjust = isCountdown && step !== null;
  // The buttons show the number of seconds after a + or − icon; their names contain that number, so
  // voice control finds them by what is on screen: "+15" is "Add 15 seconds".
  const shortAmount = step ? new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(step) : "";
  const amount = step
    ? new Intl.NumberFormat(locale, { style: "unit", unit: "second", unitDisplay: "long", maximumFractionDigits: 1 }).format(step)
    : "";
  const canSubtract = status !== "finished" && (t.remaining ?? 0) > 0;
  // Nothing to reset on a timer that has not begun.
  const canReset = status !== "idle" || t.state.elapsed > 0 || (t.state.added ?? 0) !== 0;

  // Taking the last seconds off disables −, and pressing Reset disables it: focus moves to the main
  // button instead of falling out of the timer. Only from a button that still had focus as it was
  // disabled, so a countdown that ends later never takes focus from wherever the person has gone since.
  const mainRef = React.useRef<HTMLButtonElement>(null);
  const focused = React.useRef<HTMLButtonElement | null>(null);
  useIsomorphicLayoutEffect(() => {
    const button = focused.current;
    if (!button || !button.disabled) return;
    focused.current = null;
    const active = document.activeElement;
    if (active === button || active === document.body || active === null) mainRef.current?.focus();
  });
  const keepFocus = {
    onFocus: (event: React.FocusEvent<HTMLButtonElement>) => {
      focused.current = event.currentTarget;
    },
    // A blur from becoming disabled keeps the record; any other blur means focus went elsewhere.
    onBlur: (event: React.FocusEvent<HTMLButtonElement>) => {
      if (!event.currentTarget.disabled && focused.current === event.currentTarget) focused.current = null;
    },
  };

  const buttonSize = size === "sm" ? "sm" : "lg";
  const main =
    status === "running"
      ? { text: labels.pause, icon: "pause" as const, run: t.pause }
      : status === "paused"
        ? { text: labels.resume, icon: "play" as const, run: t.resume }
        : status === "finished"
          ? { text: labels.restart, icon: "restart" as const, run: t.start }
          : { text: labels.start, icon: "play" as const, run: t.start };

  return (
    <div
      ref={ref}
      data-slot="timer"
      data-mode={t.mode}
      data-status={status}
      className={styles.base({ className: cn(classNames?.base, className) })}
    >
      <div
        data-slot="timer-display"
        className={styles.display({ className: classNames?.display })}
        style={showRing ? { width: ring.box, height: ring.box } : undefined}
      >
        {showRing ? (
          <svg
            aria-hidden="true"
            data-slot="timer-ring"
            viewBox={`0 0 ${ring.box} ${ring.box}`}
            width={ring.box}
            height={ring.box}
            className={styles.ring({ className: classNames?.ring })}
          >
            {/* In forced colours the ring is drawn in the system's text colour over a grey track. The colour
                comes through a variable rather than an inline colour, so those classes win over it. */}
            <g
              style={{ "--timer-ring": ringColor(color) } as React.CSSProperties}
              className="text-(--timer-ring) forced-colors:text-[CanvasText]"
            >
              <circle
                data-slot="timer-track"
                cx={ring.box / 2}
                cy={ring.box / 2}
                r={radius}
                fill="none"
                strokeWidth={ring.stroke}
                className="[stroke:color-mix(in_oklab,var(--timer-ring)_20%,transparent)] forced-colors:[stroke:GrayText]"
              />
              {fraction > 0 ? (
                <circle
                  ref={indicatorRef}
                  data-slot="timer-indicator"
                  cx={ring.box / 2}
                  cy={ring.box / 2}
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={ring.stroke}
                  strokeLinecap="round"
                  strokeDasharray={length}
                  strokeDashoffset={length * (1 - fraction)}
                  transform={`rotate(-90 ${ring.box / 2} ${ring.box / 2})`}
                  // Adjusting a stopped countdown eases the ring to its new length; a running one is animated.
                  className={
                    status === "running"
                      ? undefined
                      : "transition-[stroke-dashoffset] duration-(--cennge-duration) ease-tactile motion-reduce:transition-none"
                  }
                />
              ) : null}
            </g>
          </svg>
        ) : null}
        <div className={styles.center()}>
          <div
            role="timer"
            // A timer is not announced as it changes; screen readers read it when asked.
            aria-live="off"
            aria-atomic="true"
            aria-labelledby={hasLabel ? labelId : undefined}
            aria-label={hasLabel ? undefined : name}
          >
            <span
              // Restarted on finishing, so the digits pop once.
              key={status === "finished" ? "finished" : "counting"}
              aria-hidden="true"
              data-slot="timer-digits"
              className={styles.digits({ className: classNames?.digits })}
              style={fontSize ? { fontSize } : undefined}
            >
              <span className="invisible col-start-1 row-start-1">{widest}</span>
              <span className="col-start-1 row-start-1 text-center">{text}</span>
            </span>
            <span className="sr-only">{spoken}</span>
          </div>
          {hasLabel ? (
            <span
              id={labelId}
              data-slot="timer-label"
              // A long name wraps to two lines inside the ring and is cut after that; the whole of it
              // stays in the tooltip and in the name screen readers hear.
              title={showRing ? textLabel : undefined}
              className={styles.label({
                className: cn(showRing && "line-clamp-2 text-center text-balance break-words", classNames?.label),
              })}
              style={labelWidth ? { maxWidth: labelWidth } : undefined}
            >
              {label}
            </span>
          ) : null}
        </div>
      </div>

      {hideControls ? null : (
        <div
          role="group"
          aria-label={labels.controls(name)}
          data-slot="timer-controls"
          className={styles.controls({ className: classNames?.controls })}
        >
          <div className={styles.row()}>
            {showAdjust ? (
              <Button
                size={buttonSize}
                variant="flat"
                radius="full"
                aria-label={labels.subtract(amount)}
                isDisabled={!canSubtract}
                {...keepFocus}
                onClick={() => t.adjustBy(-step!)}
                className={cn("min-w-0 shrink-0 gap-0.5 px-3.5 tabular-nums", classNames?.button)}
              >
                <Sign kind="minus" />
                {shortAmount}
              </Button>
            ) : null}
            <Button
              ref={mainRef}
              size={buttonSize}
              color={color}
              radius="full"
              data-slot="timer-main"
              startContent={<Icon kind={main.icon} />}
              onClick={main.run}
              // Its usual width, narrower on a small screen, never narrower than its word.
              className={cn("min-w-min shrink", size === "sm" ? "w-28" : "w-36", classNames?.button)}
            >
              {main.text}
            </Button>
            {showAdjust ? (
              <Button
                size={buttonSize}
                variant="flat"
                radius="full"
                aria-label={labels.add(amount)}
                onClick={() => t.adjustBy(step!)}
                className={cn("min-w-0 shrink-0 gap-0.5 px-3.5 tabular-nums", classNames?.button)}
              >
                <Sign kind="plus" />
                {shortAmount}
              </Button>
            ) : null}
          </div>
          <Button
            size={size === "sm" ? "sm" : "md"}
            variant="light"
            radius="full"
            startContent={<Icon kind="reset" />}
            isDisabled={!canReset}
            {...keepFocus}
            onClick={t.reset}
            className={cn(size !== "sm" && "min-h-11", classNames?.button)}
          >
            {labels.reset}
          </Button>
        </div>
      )}
      <span aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </div>
  );
});
