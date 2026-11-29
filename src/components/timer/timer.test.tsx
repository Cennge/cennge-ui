import * as React from "react";
import { renderToString } from "react-dom/server";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { CenngeProvider } from "../../provider";
import { Timer } from "./timer";
import { useTimer, type TimerState } from "./use-timer";
import { formatTimerTime } from "./format";

const digits = () => document.querySelector('[data-slot="timer-digits"] > span:last-child')!.textContent;
const widest = () => document.querySelector('[data-slot="timer-digits"] > span:first-child')!.textContent;
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
/** Moves the clock on and lets the timer repaint, as frames and timeouts would. */
// A frame comes every 16 ms, so a little past the moment, as a screen would show it.
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms + 20));

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["Date", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "requestAnimationFrame", "cancelAnimationFrame"],
  });
  vi.setSystemTime(new Date("2026-11-29T08:00:00Z"));
});
afterEach(() => vi.useRealTimers());

describe("Timer", () => {
  it("a countdown is a timer named for screen readers, its time in words; start, pause and resume", () => {
    render(<Timer duration={90} />);
    const timer = screen.getByRole("timer", { name: "Timer" });
    expect(timer).toHaveAttribute("aria-live", "off");
    expect(digits()).toBe("1:30");
    expect(timer).toHaveTextContent("1 minute, 30 seconds left");
    press("Start");
    wait(10_000);
    expect(digits()).toBe("1:20");
    press("Pause");
    expect(timer).toHaveTextContent("1 minute, 20 seconds left, paused");
    wait(5_000);
    expect(digits()).toBe("1:20");
    press("Resume");
    wait(1_000);
    expect(digits()).toBe("1:19");
  });

  it("counts from the clock, not from ticks: a tab that slept shows the right time when it wakes", () => {
    render(<Timer duration={120} />);
    press("Start");
    // The clock moves on with no frames or timeouts run, as in a hidden tab or a locked phone.
    act(() => vi.setSystemTime(Date.now() + 47_000));
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(digits()).toBe("1:13");
  });

  it("ends once: onFinish, a vibration, a polite \"Time's up\", and the main button starts over", () => {
    const onFinish = vi.fn();
    const vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
    render(<Timer duration={3} onFinish={onFinish} vibrate />);
    press("Start");
    wait(5_000);
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(vibrate).toHaveBeenCalledWith([200, 100, 200]);
    expect(digits()).toBe("0:00");
    expect(document.querySelector('[aria-live="polite"]')).toHaveTextContent("Time's up");
    expect(screen.getByRole("timer")).toHaveTextContent("Time's up");
    expect(screen.getByRole("button", { name: "Subtract 15 seconds" })).toBeDisabled();
    expect(document.querySelector('[data-slot="timer-indicator"]')).toBeNull();
    press("Restart");
    expect(digits()).toBe("0:03");
    expect(document.querySelector('[aria-live="polite"]')).toHaveTextContent("");
    wait(4_000);
    expect(onFinish).toHaveBeenCalledTimes(2);
    Reflect.deleteProperty(navigator, "vibrate");
  });

  it("± adjusts the time left by the step; taking off more than is left ends it; + on an ended one runs again", () => {
    const onFinish = vi.fn();
    render(<Timer duration={20} adjustStep={15} onFinish={onFinish} />);
    press("Add 15 seconds");
    expect(digits()).toBe("0:35");
    press("Start");
    wait(10_000);
    press("Subtract 15 seconds");
    expect(digits()).toBe("0:10");
    press("Subtract 15 seconds");
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(digits()).toBe("0:00");
    // Focus would fall out with the disabled −; it goes to the main button.
    press("Add 15 seconds");
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
    expect(digits()).toBe("0:15");
    press("Pause");
    press("Reset");
    expect(digits()).toBe("0:20");
    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();
  });

  it("taking the last seconds off by keyboard moves focus to the main button", () => {
    render(<Timer duration={10} />);
    const subtract = screen.getByRole("button", { name: "Subtract 15 seconds" });
    press("Start");
    subtract.focus();
    fireEvent.click(subtract);
    expect(screen.getByRole("button", { name: "Restart" })).toHaveFocus();
  });

  it("a countdown that ends later leaves focus where the person put it, even after − had focus", () => {
    render(<Timer duration={20} />);
    const subtract = screen.getByRole("button", { name: "Subtract 15 seconds" });
    subtract.focus();
    fireEvent.click(subtract);
    press("Start");
    // A click on the page around it: focus leaves − for the body.
    act(() => subtract.blur());
    wait(6_000);
    expect(screen.getByRole("button", { name: "Restart" })).not.toHaveFocus();
    expect(document.activeElement).toBe(document.body);
  });

  it("Reset is disabled with nothing to reset; pressed by keyboard, focus goes to the main button", () => {
    render(<Timer duration={60} />);
    const reset = screen.getByRole("button", { name: "Reset" });
    expect(reset).toBeDisabled();
    press("Start");
    wait(3_000);
    expect(reset).toBeEnabled();
    reset.focus();
    fireEvent.click(reset);
    expect(reset).toBeDisabled();
    expect(screen.getByRole("button", { name: "Start" })).toHaveFocus();
    // An adjustment is something to reset, too.
    press("Add 15 seconds");
    expect(reset).toBeEnabled();
  });

  it("names its buttons and its announcement after the timer, so two timers on a screen are told apart", () => {
    render(
      <>
        <Timer duration={2} label="Rest" />
        <Timer duration={60} aria-label="Plank" />
        <Timer duration={60} />
      </>,
    );
    expect(screen.getByRole("group", { name: "Rest controls" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Plank controls" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Timer controls" })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Start" })[0]!);
    wait(3_000);
    expect(document.querySelector('[aria-live="polite"]')).toHaveTextContent("Rest: Time's up");
  });

  it("a finished countdown shows no time left when its duration changes", () => {
    const { rerender } = render(<Timer duration={5} />);
    press("Start");
    wait(6_000);
    rerender(<Timer duration={90} />);
    expect(digits()).toBe("0:00");
    expect(screen.getByRole("timer")).toHaveTextContent("Time's up");
    press("Add 15 seconds");
    expect(digits()).toBe("0:15");
  });

  it("taking time off a running stopwatch keeps a state that restores to the same time", () => {
    let kept: TimerState = { status: "idle", startedAt: null, elapsed: 0 };
    function Controlled() {
      const [state, setState] = React.useState(kept);
      const watch = useTimer({ mode: "stopwatch", state, onStateChange: (next) => setState((kept = next)) });
      return (
        <>
          <button onClick={watch.start}>Go</button>
          <button onClick={() => watch.adjustBy(-15)}>Less</button>
          <span data-testid="counted">{Math.floor(watch.elapsed)}</span>
        </>
      );
    }
    render(<Controlled />);
    press("Go");
    wait(10_000);
    press("Less");
    expect(screen.getByTestId("counted")).toHaveTextContent("0");
    expect(kept.elapsed).toBeGreaterThanOrEqual(0);
    wait(2_000);
    expect(screen.getByTestId("counted")).toHaveTextContent("2");
  });

  it("takes its size from the provider", () => {
    render(
      <CenngeProvider size="sm">
        <Timer duration={60} />
      </CenngeProvider>,
    );
    expect(document.querySelector('[data-slot="timer-ring"]')).toHaveAttribute("width", "136");
  });

  it("keeps running across a reload: a saved state restores the time, and one that ended while away finishes", () => {
    const saved: TimerState = { status: "running", startedAt: Date.now() - 30_000, elapsed: 10, added: 15 };
    const { unmount } = render(<Timer duration={90} defaultState={JSON.parse(JSON.stringify(saved))} />);
    // 90 + 15 seconds, 10 counted before and 30 since the run began.
    expect(digits()).toBe("1:05");
    unmount();
    const onFinish = vi.fn();
    render(<Timer duration={90} defaultState={{ ...saved, startedAt: Date.now() - 600_000 }} onFinish={onFinish} />);
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(digits()).toBe("0:00");
  });

  it("controlled: every change comes out as plain state, and the time follows the state passed in", () => {
    const onStateChange = vi.fn();
    const { rerender } = render(<Timer duration={60} state={{ status: "idle", startedAt: null, elapsed: 0 }} onStateChange={onStateChange} />);
    press("Start");
    expect(onStateChange).toHaveBeenLastCalledWith({ status: "running", startedAt: Date.now(), elapsed: 0, added: 0 });
    // Not applied by the parent yet: still idle.
    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();
    rerender(<Timer duration={60} state={{ status: "paused", startedAt: null, elapsed: 42 }} onStateChange={onStateChange} />);
    expect(digits()).toBe("0:18");
    // Anything broken read back from storage counts as idle.
    rerender(<Timer duration={60} state={{ status: "lost" as never, startedAt: null, elapsed: Number.NaN }} />);
    expect(digits()).toBe("1:00");
  });

  it("a stopwatch counts up, in tenths when asked, with no ± and no ring", () => {
    render(<Timer mode="stopwatch" precision="tenths" />);
    expect(screen.getByRole("timer", { name: "Stopwatch" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /seconds/ })).toBeNull();
    expect(document.querySelector('[data-slot="timer-ring"]')).toBeNull();
    press("Start");
    wait(1_530);
    expect(digits()).toBe("0:01.5");
    expect(screen.getByRole("timer")).toHaveTextContent("1 second");
    // The width is held for the first hour.
    expect(widest()).toBe("9:59.9");
  });

  it("the digits hold the width of the countdown's length while it counts down", () => {
    render(<Timer duration={600} />);
    expect(widest()).toBe("10:00");
    press("Start");
    wait(2_000);
    expect(digits()).toBe("9:58");
    expect(widest()).toBe("10:00");
  });

  it("a visible label names the timer; hideControls and hideRing leave the digits alone", () => {
    render(<Timer duration={90} label="Rest" hideControls hideRing />);
    expect(screen.getByRole("timer", { name: "Rest" })).toBeInTheDocument();
    expect(screen.queryByRole("group")).toBeNull();
    expect(document.querySelector('[data-slot="timer-ring"]')).toBeNull();
  });

  it("drives the timer from useTimer, its time and controls shared with the rest of the screen", () => {
    function Workout() {
      const rest = useTimer({ duration: 60 });
      return (
        <>
          <Timer timer={rest} hideControls />
          <button onClick={rest.start}>Log set</button>
          <span data-testid="left">{Math.ceil(rest.remaining!)}</span>
        </>
      );
    }
    render(<Workout />);
    press("Log set");
    wait(12_000);
    expect(digits()).toBe("0:48");
    expect(screen.getByTestId("left")).toHaveTextContent("48");
  });

  it("takes its words and its locale from props and the provider", () => {
    render(
      <CenngeProvider locale="de-DE">
        <Timer
          duration={75}
          labels={{
            countdown: "Pause",
            start: "Los",
            add: (amount) => `${amount} mehr`,
            subtract: (amount) => `${amount} weniger`,
            remaining: (time) => `noch ${time}`,
          }}
        />
      </CenngeProvider>,
    );
    expect(screen.getByRole("timer", { name: "Pause" })).toHaveTextContent(/noch 1 Minute, 15 Sekunden/);
    expect(screen.getByRole("button", { name: "Los" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "15 Sekunden mehr" })).toBeInTheDocument();
  });

  it("formats hours and other locales", () => {
    expect(formatTimerTime(3725)).toBe("1:02:05");
    expect(formatTimerTime(65.37, { tenths: true, locale: "de-DE" })).toBe("1:05,3");
    expect(formatTimerTime(-4)).toBe("0:00");
  });

  it("renders on the server as its state says, without the clock", () => {
    const html = renderToString(
      <Timer duration={90} defaultState={{ status: "running", startedAt: Date.now() - 20_000, elapsed: 30 }} />,
    );
    expect(html).toContain('role="timer"');
    expect(html).toContain("1:00");
  });
});
