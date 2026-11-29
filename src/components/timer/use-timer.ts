import * as React from "react";
import { useIsHydrated } from "../../utils/use-is-hydrated";

export type TimerMode = "countdown" | "stopwatch";

export type TimerStatus = "idle" | "running" | "paused" | "finished";

/**
 * Everything a timer needs to carry on after a reload: plain numbers, safe to keep in `localStorage` or
 * on a server. Time is read from the clock, so a running timer restored later is still right.
 */
export interface TimerState {
  status: TimerStatus;
  /** When the current run began, in milliseconds since the epoch (`Date.now()`); `null` unless running. */
  startedAt: number | null;
  /** Seconds counted before `startedAt`; while paused, all of them. */
  elapsed: number;
  /** Seconds added to a countdown's `duration` by `adjustBy`, negative when taken off. @default 0 */
  added?: number;
}

export interface UseTimerOptions {
  /** @default "countdown" */
  mode?: TimerMode;
  /** The countdown's length in seconds, before `adjustBy`. @default 60 */
  duration?: number;
  /** The state, controlled: pass it back from `onStateChange`. */
  state?: TimerState;
  /** The state to begin with, uncontrolled: e.g. one saved before a reload. */
  defaultState?: TimerState;
  /** Called on every start, pause, reset, adjustment and finish, with the state to keep. */
  onStateChange?: (state: TimerState) => void;
  /**
   * Called once when a countdown reaches zero, also when a restored timer turns out to have ended while
   * the page was closed.
   */
  onFinish?: () => void;
  /**
   * Vibrate the phone when a countdown ends, where the browser can (`navigator.vibrate`): `true` for a
   * short double buzz, or a pattern in milliseconds.
   */
  vibrate?: boolean | number | readonly number[];
  /** How often the time shown changes: every second, or every tenth for a stopwatch. @default "seconds" */
  precision?: "seconds" | "tenths";
}

export interface TimerControls {
  mode: TimerMode;
  status: TimerStatus;
  /** The current state, to save and restore. */
  state: TimerState;
  isRunning: boolean;
  /** Seconds counted so far, with fractions. */
  elapsed: number;
  /** A countdown's seconds left, with fractions; `null` for a stopwatch. */
  remaining: number | null;
  /** A countdown's length in seconds, adjustments included; `null` for a stopwatch. */
  duration: number | null;
  precision: "seconds" | "tenths";
  /** Runs from where it is; a finished countdown starts over. */
  start: () => void;
  pause: () => void;
  /** Runs a paused timer on. */
  resume: () => void;
  /** Pauses a running timer, starts any other. */
  toggle: () => void;
  /** Back to zero and the countdown's own `duration`, stopped. */
  reset: () => void;
  /**
   * Adds seconds (or takes them off, when negative): to the time left of a countdown, never below none
   * left, which ends it, and to an ended countdown, which runs again for that long; to the time counted
   * of a stopwatch, never below zero.
   */
  adjustBy: (seconds: number) => void;
}

const idle: TimerState = {
  status: "idle",
  startedAt: null,
  elapsed: 0,
  added: 0,
};
const statuses: readonly TimerStatus[] = ["idle", "running", "paused", "finished"];
const finite = (n: unknown, fallback = 0) => (typeof n === "number" && Number.isFinite(n) ? n : fallback);

/** A state read from storage may be anything: broken parts fall back, a run with no start is paused. */
function normalize(state: TimerState | undefined): TimerState {
  if (!state || typeof state !== "object") return idle;
  const status = statuses.includes(state.status) ? state.status : "idle";
  const startedAt = typeof state.startedAt === "number" && Number.isFinite(state.startedAt) ? state.startedAt : null;
  return {
    status: status === "running" && startedAt === null ? "paused" : status,
    startedAt: status === "running" ? startedAt : null,
    elapsed: Math.max(0, finite(state.elapsed)),
    added: finite(state.added),
  };
}

/** Seconds counted by `at` (ms since the epoch): never fewer than before the run began. */
const elapsedAt = (state: TimerState, at: number) =>
  state.status === "running" && state.startedAt !== null
    ? state.elapsed + Math.max(0, at - state.startedAt) / 1000
    : state.elapsed;

const defaultVibration = [200, 100, 200];

/**
 * A stopwatch or a countdown, kept as timestamps rather than counted ticks: the time stays right when the
 * tab sleeps or the phone locks. It repaints only while running and visible, once per change of the time
 * shown, and ends a countdown on time in a background tab.
 */
export function useTimer(options: UseTimerOptions = {}): TimerControls {
  const { mode = "countdown", duration: durationOption = 60, state: stateProp, defaultState, precision = "seconds" } = options;
  const isCountdown = mode === "countdown";
  const isControlled = stateProp !== undefined;
  const [innerState, setInnerState] = React.useState(() => normalize(defaultState));
  const state = isControlled ? normalize(stateProp) : innerState;
  const base = Math.max(0, finite(durationOption, 60));
  const total = Math.max(0, base + (state.added ?? 0));

  // The latest of everything, for the callbacks below and the ticking loop.
  const latest = React.useRef({ state, total, isCountdown, options });
  latest.current = { state, total, isCountdown, options };

  const hydrated = useIsHydrated();
  const [now, setNow] = React.useState(() => Date.now());
  // What was finished last, so onFinish fires once per run however often the end is noticed.
  const finishedRun = React.useRef<string | null>(null);

  const commit = React.useCallback(
    (next: TimerState) => {
      latest.current = { ...latest.current, state: next };
      if (!isControlled) setInnerState(next);
      latest.current.options.onStateChange?.(next);
    },
    [isControlled],
  );

  const finish = React.useCallback(
    (from: TimerState, at: number) => {
      const run = `${from.startedAt}|${from.elapsed}|${from.added ?? 0}`;
      if (finishedRun.current === run) return;
      finishedRun.current = run;
      const { total: end, options: current } = latest.current;
      setNow(at);
      commit({
        status: "finished",
        startedAt: null,
        elapsed: end,
        added: from.added ?? 0,
      });
      const pattern = current.vibrate === true ? defaultVibration : current.vibrate;
      if (pattern && typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        try {
          navigator.vibrate(pattern as number | number[]);
        } catch {
          // Refused without a recent tap; the screen still says it.
        }
      }
      current.onFinish?.();
    },
    [commit],
  );

  /** Ends a countdown whose time is up. */
  const check = React.useCallback(
    (at: number) => {
      const { state: current, total: end, isCountdown: counting } = latest.current;
      if (counting && current.status === "running" && elapsedAt(current, at) >= end - 1e-6) finish(current, at);
    },
    [finish],
  );

  React.useEffect(() => {
    if (state.status !== "running") return;
    const tenths = precision === "tenths";
    // The time shown at a moment: a countdown shows whole seconds left, a stopwatch what it counted.
    const shownAt = (at: number) => {
      const { state: current, total: end, isCountdown: counting } = latest.current;
      const counted = elapsedAt(current, at);
      return counting ? Math.ceil(end - counted - 1e-6) : Math.floor(counted * (tenths ? 10 : 1) + 1e-6);
    };
    let shown = shownAt(Date.now());
    let frame = 0;
    // Animation frames stop on their own in a hidden tab: nothing repaints there.
    const tick = () => {
      const at = Date.now();
      const next = shownAt(at);
      if (next !== shown) {
        shown = next;
        setNow(at);
        check(at);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    // A timeout still runs in a background tab, so the countdown ends (and vibrates) on time there.
    const left = latest.current.isCountdown ? latest.current.total - elapsedAt(latest.current.state, Date.now()) : Infinity;
    const timeout = Number.isFinite(left) ? setTimeout(() => check(Date.now()), Math.max(0, left * 1000) + 15) : undefined;
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      const at = Date.now();
      setNow(at);
      check(at);
    };
    document.addEventListener("visibilitychange", onVisible);
    // A run restored or handed in from outside shows the time of now, not of when this mounted.
    setNow(Date.now());
    check(Date.now());
    return () => {
      cancelAnimationFrame(frame);
      if (timeout !== undefined) clearTimeout(timeout);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [state.status, state.startedAt, state.elapsed, state.added, total, isCountdown, precision, check]);

  const start = React.useCallback(() => {
    const { state: current } = latest.current;
    if (current.status === "running") return;
    const at = Date.now();
    setNow(at);
    finishedRun.current = null;
    commit(
      current.status === "finished"
        ? { status: "running", startedAt: at, elapsed: 0, added: 0 }
        : {
            status: "running",
            startedAt: at,
            elapsed: current.elapsed,
            added: current.added ?? 0,
          },
    );
  }, [commit]);

  const pause = React.useCallback(() => {
    const { state: current, total: end, isCountdown: counting } = latest.current;
    if (current.status !== "running") return;
    const at = Date.now();
    setNow(at);
    const counted = elapsedAt(current, at);
    commit({
      status: "paused",
      startedAt: null,
      elapsed: counting ? Math.min(counted, end) : counted,
      added: current.added ?? 0,
    });
  }, [commit]);

  const resume = React.useCallback(() => {
    if (latest.current.state.status === "paused") start();
  }, [start]);

  const toggle = React.useCallback(() => {
    if (latest.current.state.status === "running") pause();
    else start();
  }, [pause, start]);

  const reset = React.useCallback(() => {
    finishedRun.current = null;
    setNow(Date.now());
    commit(idle);
  }, [commit]);

  const adjustBy = React.useCallback(
    (seconds: number) => {
      const amount = finite(seconds);
      const { state: current, total: end, isCountdown: counting } = latest.current;
      if (amount === 0) return;
      const at = Date.now();
      if (current.status === "finished") {
        // More time on a countdown that has ended runs it again for that long: "15 more seconds".
        if (!counting || amount < 0) return;
        setNow(at);
        finishedRun.current = null;
        commit({
          status: "running",
          startedAt: at,
          elapsed: end,
          added: (current.added ?? 0) + amount,
        });
        return;
      }
      setNow(at);
      const counted = elapsedAt(current, at);
      if (!counting) {
        // The count never goes below zero. A running one starts its run again from now, so `elapsed`
        // stays what was counted before `startedAt` and never goes negative in the state kept.
        commit(
          current.status === "running"
            ? { ...current, startedAt: at, elapsed: Math.max(0, counted + amount) }
            : { ...current, elapsed: Math.max(0, current.elapsed + amount) },
        );
        return;
      }
      // A countdown ends no earlier than now: taking off more than is left ends it.
      const nextTotal = Math.max(end + amount, current.status === "idle" ? 0 : counted);
      const next = {
        ...current,
        added: (current.added ?? 0) + (nextTotal - end),
      };
      commit(next);
      if (current.status !== "idle" && nextTotal - counted <= 1e-6) {
        latest.current = { ...latest.current, total: nextTotal };
        finish(next, at);
      }
    },
    [commit, finish],
  );

  // On the server and while hydrating, a running timer shows where its state says it was, so the HTML
  // matches; the clock takes over right after.
  const elapsed = hydrated ? elapsedAt(state, Math.max(now, state.startedAt ?? 0)) : state.elapsed;
  // A finished countdown has counted all of it, even after `duration` changes: no time left beside "Time's up".
  const counted = isCountdown ? (state.status === "finished" ? total : Math.min(elapsed, total)) : elapsed;

  return {
    mode,
    status: state.status,
    state,
    isRunning: state.status === "running",
    elapsed: counted,
    remaining: isCountdown ? Math.max(0, total - counted) : null,
    duration: isCountdown ? total : null,
    precision,
    start,
    pause,
    resume,
    toggle,
    reset,
    adjustBy,
  };
}
