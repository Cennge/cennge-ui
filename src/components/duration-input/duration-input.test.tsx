import { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { DurationInput } from "./duration-input";

const field = (name = "Plank") => screen.getByRole("spinbutton", { name });
const typeAndLeave = (text: string, name?: string) => {
  fireEvent.change(field(name), { target: { value: text } });
  fireEvent.blur(field(name));
};
const caretAt = (position: number) => (field() as HTMLInputElement).setSelectionRange(position, position);
const press = (key: string) => fireEvent.keyDown(field(), { key });

describe("DurationInput", () => {
  it("shows seconds as clock digits in its format", () => {
    const { rerender } = render(<DurationInput label="Plank" value={90} />);
    expect(field()).toHaveValue("1:30");
    rerender(<DurationInput label="Plank" value={27000} format="h:mm" />);
    expect(field()).toHaveValue("7:30");
    rerender(<DurationInput label="Plank" value={null} format="h:mm:ss" />);
    expect(field()).toHaveValue("");
    expect(field()).toHaveAttribute("placeholder", "H:MM:SS");
  });

  it("reads typed text when the field loses focus, rounded to the smallest part", () => {
    const onValueChange = vi.fn();
    render(<DurationInput label="Plank" format="h:mm" onValueChange={onValueChange} />);
    typeAndLeave("1h 30m");
    expect(onValueChange).toHaveBeenLastCalledWith(5400);
    expect(field()).toHaveValue("1:30");
    typeAndLeave("90s");
    expect(onValueChange).toHaveBeenLastCalledWith(120);
    typeAndLeave("");
    expect(onValueChange).toHaveBeenLastCalledWith(null);
  });

  it("keeps the last value and explains when the text is not a duration", () => {
    const onValueChange = vi.fn();
    render(<DurationInput label="Plank" defaultValue={60} max={600} onValueChange={onValueChange} />);
    typeAndLeave("a while");
    expect(field()).toHaveValue("a while");
    expect(field()).toHaveAttribute("aria-invalid", "true");
    expect(field()).toHaveAccessibleDescription("Enter a duration as MM:SS");
    typeAndLeave("20 min");
    expect(field()).toHaveAccessibleDescription("Choose a duration of at most 10:00");
    expect(onValueChange).not.toHaveBeenCalled();
    press("Escape");
    expect(field()).toHaveValue("1:00");
    expect(field()).not.toHaveAttribute("aria-invalid");
  });

  it("formatError translates the reasons", () => {
    render(
      <DurationInput
        label="Plank"
        min={30}
        max={300}
        formatError={(error) => (error.type === "invalid" ? `Формат ${error.pattern}` : `От ${error.min} до ${error.max}`)}
      />,
    );
    typeAndLeave("10");
    expect(field()).toHaveAccessibleDescription("От 0:30 до 5:00");
  });

  it("does not report a value that was only shown rounded", () => {
    const onValueChange = vi.fn();
    render(<DurationInput label="Plank" defaultValue={89.6} onValueChange={onValueChange} />);
    fireEvent.blur(field());
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("arrow keys change the part under the caret and carry", () => {
    const onValueChange = vi.fn();
    render(<DurationInput label="Plank" defaultValue={50} step={5} onValueChange={onValueChange} />);
    field().focus();
    caretAt(4); // in the seconds
    press("ArrowUp");
    expect(field()).toHaveValue("0:55");
    press("ArrowUp");
    expect(field()).toHaveValue("1:00"); // carried into the minutes
    caretAt(1); // in the minutes
    press("ArrowUp");
    expect(field()).toHaveValue("2:00");
    press("PageUp");
    expect(field()).toHaveValue("12:00");
    caretAt(4);
    press("PageDown");
    expect(field()).toHaveValue("11:10");
    expect(onValueChange).toHaveBeenLastCalledWith(670);
  });

  it("seconds snap to the step; the whole text selected moves the smallest part", () => {
    render(<DurationInput label="Plank" defaultValue={47} step={15} />);
    field().focus();
    (field() as HTMLInputElement).select();
    press("ArrowUp");
    expect(field()).toHaveValue("1:00");
    press("ArrowDown");
    expect(field()).toHaveValue("0:45");
  });

  it("stops at min and max", () => {
    render(<DurationInput label="Plank" defaultValue={7200} format="h:mm" min={3600} max={4 * 3600} />);
    field().focus();
    caretAt(0);
    press("ArrowDown");
    press("ArrowDown");
    expect(field()).toHaveValue("1:00");
    press("PageUp");
    expect(field()).toHaveValue("4:00");
  });

  it("from empty, the arrows start at min", () => {
    render(<DurationInput label="Plank" min={30} />);
    field().focus();
    press("ArrowUp");
    expect(field()).toHaveValue("0:30");
  });

  it("buttons step by `step`, are named with it, and disable at the bounds", () => {
    const onValueChange = vi.fn();
    render(<DurationInput label="Plank" defaultValue={285} step={15} max={300} onValueChange={onValueChange} />);
    const add = screen.getByRole("button", { name: "Add 15 seconds" });
    fireEvent.pointerDown(add, { button: 0 });
    fireEvent.pointerUp(window);
    expect(onValueChange).toHaveBeenLastCalledWith(300);
    expect(add).toBeDisabled();
    expect(screen.getByRole("button", { name: "Subtract 15 seconds" })).toBeEnabled();
  });

  it("screen readers hear a spoken duration", () => {
    const { rerender } = render(<DurationInput label="Plank" value={5400} format="h:mm" />);
    expect(field()).toHaveAttribute("aria-valuetext", "1 hour, 30 minutes");
    expect(field()).toHaveAttribute("aria-valuenow", "5400");
    rerender(<DurationInput label="Plank" value={0} />);
    expect(field()).toHaveAttribute("aria-valuetext", "0 seconds");
    rerender(<DurationInput label="Plank" value={65} locale="ru-RU" />);
    expect(field()).toHaveAttribute("aria-valuetext", "1 минута 5 секунд");
  });

  it("without Intl.DurationFormat, the words come from the labels", () => {
    const intl = Intl as unknown as { DurationFormat?: unknown };
    const original = intl.DurationFormat;
    delete intl.DurationFormat;
    try {
      const { rerender } = render(<DurationInput label="Plank" value={3725} format="h:mm:ss" />);
      expect(field()).toHaveAttribute("aria-valuetext", "1 hour, 2 minutes, 5 seconds");
      rerender(<DurationInput label="Plank" value={3725} format="h:mm:ss" labels={{ hours: (n) => `${n} h` }} />);
      expect(field()).toHaveAttribute("aria-valuetext", "1 h, 2 minutes, 5 seconds");
    } finally {
      intl.DurationFormat = original;
    }
  });

  it("labels of its own win over Intl.DurationFormat", () => {
    render(<DurationInput label="Plank" value={90} labels={{ minutes: (n) => `${n} min`, seconds: (n) => `${n} sec` }} />);
    expect(field()).toHaveAttribute("aria-valuetext", "1 min, 30 sec");
  });

  it("submits seconds under its name, already on Enter", () => {
    function Form() {
      const [value, setValue] = useState<number | null>(null);
      return <DurationInput label="Plank" name="plank" value={value} onValueChange={setValue} />;
    }
    render(<Form />);
    fireEvent.change(field(), { target: { value: "1:45" } });
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(document.querySelector<HTMLInputElement>('input[type="hidden"][name="plank"]')?.value).toBe("105");
  });

  it("refused text fails the form's check, so Enter does not send the old value", () => {
    render(
      <form>
        <DurationInput label="Plank" name="plank" defaultValue={60} isRequired />
      </form>,
    );
    const form = document.querySelector("form")!;
    fireEvent.change(field(), { target: { value: "seven" } });
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(form.checkValidity()).toBe(false);
    expect((field() as HTMLInputElement).validationMessage).toBe("Enter a duration as MM:SS");
    press("Escape");
    expect(form.checkValidity()).toBe(true);
  });

  it("says a refusal politely, and a button's step when focus is elsewhere", () => {
    render(<DurationInput label="Plank" defaultValue={90} step={15} />);
    const live = document.querySelector('[aria-live="polite"]')!;
    typeAndLeave("soon");
    expect(live).toHaveTextContent("Enter a duration as MM:SS");
    fireEvent.change(field(), { target: { value: "1:30" } });
    expect(live).toHaveTextContent("");
    fireEvent.blur(field());
    fireEvent.click(screen.getByRole("button", { name: "Add 15 seconds" }), { detail: 0 });
    expect(field()).toHaveValue("1:45");
    expect(live).toHaveTextContent("1 minute, 45 seconds");
  });

  it("shows what a controlling parent kept, not what was typed", () => {
    function Capped() {
      const [value, setValue] = useState<number | null>(300);
      return <DurationInput label="Plank" value={value} onValueChange={(next) => setValue(Math.min(next ?? 0, 300))} />;
    }
    render(<Capped />);
    typeAndLeave("6:40");
    expect(field()).toHaveValue("5:00");
    expect(field()).toHaveAttribute("aria-valuenow", "300");
  });

  it("an arrow that changed nothing leaves no selection for the next keystroke", () => {
    render(<DurationInput label="Plank" defaultValue={600} max={600} />);
    field().focus();
    caretAt(1);
    press("ArrowUp"); // at max: nothing changes
    const input = field() as HTMLInputElement;
    fireEvent.change(input, { target: { value: "10:0" } });
    expect([input.selectionStart, input.selectionEnd]).toEqual([4, 4]);
  });

  it("rounds the step and the limits to the parts it shows", () => {
    const onValueChange = vi.fn();
    render(<DurationInput label="Plank" format="h:mm" defaultValue={0} step={30} min={-30} max={90} onValueChange={onValueChange} />);
    expect(field()).toHaveAttribute("aria-valuemin", "0");
    expect(field()).toHaveAttribute("aria-valuemax", "60");
    expect(screen.getByRole("button", { name: "Subtract 1 minute" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Add 1 minute" }), { detail: 0 });
    expect(onValueChange).toHaveBeenLastCalledWith(60);
    typeAndLeave("0:02");
    expect(field()).toHaveAccessibleDescription("Choose a duration of at most 0:01");
  });

  describe("press and hold", () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it("speeds up, then moves by whole minutes", () => {
      const onValueChange = vi.fn();
      render(<DurationInput label="Plank" format="h:mm:ss" defaultValue={0} onValueChange={onValueChange} />);
      fireEvent.pointerDown(screen.getByRole("button", { name: "Add 1 second" }), { button: 0 });
      act(() => void vi.advanceTimersByTime(2400));
      const beforeBig = onValueChange.mock.lastCall?.[0] as number;
      expect(beforeBig).toBeGreaterThan(30); // a flat 80 ms beat would be at 25
      act(() => void vi.advanceTimersByTime(1200));
      const after = onValueChange.mock.lastCall?.[0] as number;
      expect(after % 60).toBe(0);
      expect(after).toBeGreaterThanOrEqual(beforeBig + 5 * 60);
      fireEvent.pointerUp(window);
    });

    it("stops when the window loses focus", () => {
      const onValueChange = vi.fn();
      render(<DurationInput label="Plank" defaultValue={0} onValueChange={onValueChange} />);
      fireEvent.pointerDown(screen.getByRole("button", { name: "Add 1 second" }), { button: 0 });
      act(() => void window.dispatchEvent(new Event("blur")));
      act(() => void vi.advanceTimersByTime(2000));
      expect(onValueChange).toHaveBeenCalledTimes(1);
    });
  });

  it("read-only and disabled fields do not change", () => {
    const onValueChange = vi.fn();
    render(<DurationInput label="Plank" defaultValue={60} isReadOnly onValueChange={onValueChange} />);
    field().focus();
    press("ArrowUp");
    expect(field()).toHaveValue("1:00");
    expect(screen.getByRole("button", { name: "Add 1 second" })).toBeDisabled();
    expect(onValueChange).not.toHaveBeenCalled();
  });
});
