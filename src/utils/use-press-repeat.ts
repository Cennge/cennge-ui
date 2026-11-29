import * as React from "react";

/*
 * Press and hold: the first repeat comes after HOLD_DELAY, then the gaps shrink from `firstGap` as
 * `nextGap` says. Held past BIG_STEPS_AFTER, it moves in big steps, so a long range is crossed in seconds.
 */
const HOLD_DELAY = 400;
const BIG_STEPS_AFTER = 2500;
const REPEAT_BIG = 120;

/** Each gap sooner than the last, down to 70 ms: still slow enough to let go on the right count of reps. */
const defaultNextGap = (gap: number) => Math.max(70, Math.round(gap * 0.9));

export interface PressRepeatOptions {
  /** One step. `big` once the hold has gone on for a while and `bigSteps` is on. */
  onStep: (direction: 1 | -1, big: boolean) => void;
  /**
   * Whether a long hold moves in big steps. Only where they are much bigger than a step: a slower beat of
   * similar steps would feel like braking.
   */
  bigSteps: boolean;
  /** Disabled or read-only: a running hold stops. */
  isDisabled: boolean;
  /** @default 150 */
  firstGap?: number;
  /** The gap after `gap`. @default 10% shorter each time, down to 70 ms */
  nextGap?: (gap: number) => number;
}

/**
 * The − / + buttons of a field, pressed and held. Returns the buttons' handlers and `stop`, for the step
 * that reaches a bound. Every step goes through the newest `onStep`, so a hold sees props changed mid-hold
 * (a lower max, a new step).
 */
export function usePressRepeat(options: PressRepeatOptions) {
  const latest = React.useRef(options);
  latest.current = options;

  // One press and hold at a time. A pending timeout checks `session` to know its hold is still on.
  const hold = React.useRef<{ session?: object; timer?: ReturnType<typeof setTimeout>; cleanup?: () => void }>({});
  const stop = React.useCallback(() => {
    clearTimeout(hold.current.timer);
    hold.current.cleanup?.();
    hold.current = {};
  }, []);
  React.useEffect(() => stop, [stop]);
  React.useEffect(() => {
    if (options.isDisabled) stop();
  }, [options.isDisabled, stop]);

  const start = (direction: 1 | -1) => {
    stop();
    const session = {};
    const startedAt = Date.now();
    const onHidden = () => {
      if (document.visibilityState === "hidden") stop();
    };
    // The release can happen anywhere; a lost window or a hidden tab ends the hold too.
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    window.addEventListener("blur", stop);
    document.addEventListener("visibilitychange", onHidden);
    hold.current = {
      session,
      cleanup: () => {
        window.removeEventListener("pointerup", stop);
        window.removeEventListener("pointercancel", stop);
        window.removeEventListener("blur", stop);
        document.removeEventListener("visibilitychange", onHidden);
      },
    };
    latest.current.onStep(direction, false);
    let wait = latest.current.firstGap ?? 150;
    const repeatStep = () => {
      if (hold.current.session !== session) return;
      const big = Date.now() - startedAt >= BIG_STEPS_AFTER && latest.current.bigSteps;
      latest.current.onStep(direction, big);
      if (hold.current.session !== session) return; // stopped at a bound
      hold.current.timer = setTimeout(repeatStep, big ? REPEAT_BIG : wait);
      wait = (latest.current.nextGap ?? defaultNextGap)(wait);
    };
    if (hold.current.session === session) hold.current.timer = setTimeout(repeatStep, HOLD_DELAY);
  };

  const pressHandlers = (direction: 1 | -1) => ({
    onPointerDown: (event: React.PointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0) return;
      event.preventDefault(); // keep focus where it is
      // A touch is captured by the button it starts on, so pointerleave would only come with the release.
      // Without the capture, a finger sliding off the button stops the repeat, as the mouse does. A finger
      // that starts to scroll cancels the pointer.
      const target = event.currentTarget;
      if (target.hasPointerCapture?.(event.pointerId)) target.releasePointerCapture(event.pointerId);
      start(direction);
    },
    onPointerLeave: stop,
    // A long press on a phone opens no menu over the button.
    onContextMenu: (event: React.MouseEvent<HTMLButtonElement>) => event.preventDefault(),
    // Screen readers and keyboard "click" without a pointer: detail is 0.
    onClick: (event: React.MouseEvent<HTMLButtonElement>) => {
      if (event.detail === 0) latest.current.onStep(direction, false);
    },
  });

  return { stop, pressHandlers };
}
