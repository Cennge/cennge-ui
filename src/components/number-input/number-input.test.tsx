import { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { NumberInput } from "./number-input";

const field = () => screen.getByRole("spinbutton");

describe("NumberInput", () => {
  it("is a labelled spinbutton exposing value, bounds and formatted text", () => {
    render(<NumberInput label="Stars" defaultValue={1234.5} min={0} max={10000} />);
    const input = screen.getByRole("spinbutton", { name: "Stars" });
    expect(input).toHaveValue("1,234.5");
    expect(input).toHaveAttribute("aria-valuenow", "1234.5");
    expect(input).toHaveAttribute("aria-valuemin", "0");
    expect(input).toHaveAttribute("aria-valuemax", "10000");
    expect(input).toHaveAttribute("aria-valuetext", "1,234.5");
  });

  it("reports parsed values while typing and refuses letters", () => {
    const onValueChange = vi.fn();
    render(<NumberInput label="Stars" onValueChange={onValueChange} />);
    fireEvent.change(field(), { target: { value: "42" } });
    expect(onValueChange).toHaveBeenLastCalledWith(42);
    fireEvent.change(field(), { target: { value: "42x" } });
    expect(field()).toHaveValue("42");
    fireEvent.change(field(), { target: { value: "" } });
    expect(onValueChange).toHaveBeenLastCalledWith(null);
  });

  it("steps with arrows and PageUp/PageDown, Home/End jump to the bounds", () => {
    render(<NumberInput label="Stars" defaultValue={5} min={0} max={100} />);
    fireEvent.keyDown(field(), { key: "ArrowUp" });
    expect(field()).toHaveValue("6");
    fireEvent.keyDown(field(), { key: "PageUp" });
    expect(field()).toHaveValue("16");
    fireEvent.keyDown(field(), { key: "PageDown" });
    fireEvent.keyDown(field(), { key: "ArrowDown" });
    expect(field()).toHaveValue("5");
    fireEvent.keyDown(field(), { key: "End" });
    expect(field()).toHaveValue("100");
    fireEvent.keyDown(field(), { key: "ArrowUp" });
    expect(field()).toHaveValue("100");
    fireEvent.keyDown(field(), { key: "Home" });
    expect(field()).toHaveValue("0");
  });

  it("steps decimals without floating point noise", () => {
    render(<NumberInput label="Ratio" defaultValue={0.2} step={0.1} />);
    fireEvent.keyDown(field(), { key: "ArrowUp" });
    expect(field()).toHaveAttribute("aria-valuenow", "0.3");
    expect(field()).toHaveValue("0.3");
  });

  it("clamps and formats on blur", () => {
    const onValueChange = vi.fn();
    render(<NumberInput label="Stars" min={0} max={1000} onValueChange={onValueChange} />);
    fireEvent.focus(field());
    fireEvent.change(field(), { target: { value: "5000" } });
    fireEvent.blur(field());
    expect(onValueChange).toHaveBeenLastCalledWith(1000);
    expect(field()).toHaveValue("1,000");
  });

  it("reverts an unfinished value like a lone minus sign", () => {
    render(<NumberInput label="Delta" defaultValue={3} />);
    fireEvent.focus(field());
    fireEvent.change(field(), { target: { value: "-" } });
    fireEvent.blur(field());
    expect(field()).toHaveValue("3");
  });

  it("parses and formats per locale", () => {
    render(<NumberInput label="Цена" locale="ru-RU" defaultValue={null} />);
    fireEvent.focus(field());
    fireEvent.change(field(), { target: { value: "1234,5" } });
    fireEvent.blur(field());
    expect(field()).toHaveAttribute("aria-valuenow", "1234.5");
    expect((field() as HTMLInputElement).value).toMatch(/^1\s234,5$/);
  });

  it("supports currency and percent formats", () => {
    render(
      <>
        <NumberInput label="Price" defaultValue={1234.5} formatOptions={{ style: "currency", currency: "USD" }} />
        <NumberInput label="Share" defaultValue={0.25} formatOptions={{ style: "percent" }} />
      </>,
    );
    expect(screen.getByRole("spinbutton", { name: "Price" })).toHaveValue("$1,234.50");
    const share = screen.getByRole("spinbutton", { name: "Share" });
    expect(share).toHaveValue("25%");
    fireEvent.keyDown(share, { key: "ArrowUp" });
    expect(share).toHaveValue("26%");
    expect(share).toHaveAttribute("aria-valuenow", "0.26");
  });

  it("disables the buttons at the bounds", () => {
    render(<NumberInput label="Seats" defaultValue={1} min={1} max={3} />);
    expect(screen.getByRole("button", { name: "Decrease" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Increase" })).toBeEnabled();
  });

  it("submits the raw number through a hidden input", () => {
    render(<NumberInput label="Budget" name="budget" defaultValue={12000} />);
    const hidden = document.querySelector('input[type="hidden"][name="budget"]');
    expect(hidden).toHaveValue("12000");
    expect(field()).toHaveValue("12,000");
  });

  it("works controlled", () => {
    function Controlled() {
      const [value, setValue] = useState<number | null>(10);
      return (
        <>
          <NumberInput label="Qty" value={value} onValueChange={setValue} />
          <button type="button" onClick={() => setValue(99)}>
            set
          </button>
        </>
      );
    }
    render(<Controlled />);
    fireEvent.keyDown(field(), { key: "ArrowUp" });
    expect(field()).toHaveValue("11");
    fireEvent.click(screen.getByRole("button", { name: "set" }));
    expect(field()).toHaveValue("99");
  });

  it("read-only ignores stepping", () => {
    render(<NumberInput label="Locked" defaultValue={7} isReadOnly />);
    fireEvent.keyDown(field(), { key: "ArrowUp" });
    expect(field()).toHaveValue("7");
  });

  it("steps by 2.5 for plates and brings a typed weight back onto the grid", () => {
    render(<NumberInput label="Weight" defaultValue={60} min={0} step={2.5} />);
    fireEvent.keyDown(field(), { key: "ArrowUp" });
    expect(field()).toHaveValue("62.5");
    fireEvent.keyDown(field(), { key: "PageUp" });
    expect(field()).toHaveValue("87.5");
    fireEvent.focus(field());
    fireEvent.change(field(), { target: { value: "61" } });
    fireEvent.keyDown(field(), { key: "ArrowUp" });
    expect(field()).toHaveValue("62.5");
    fireEvent.change(field(), { target: { value: "61" } });
    fireEvent.keyDown(field(), { key: "ArrowDown" });
    expect(field()).toHaveValue("60");
  });

  it("counts the step grid from 0, not from min", () => {
    render(<NumberInput label="Rest" defaultValue={30} min={1} step={5} />);
    fireEvent.keyDown(field(), { key: "ArrowUp" });
    expect(field()).toHaveValue("35");
    fireEvent.keyDown(field(), { key: "ArrowDown" });
    expect(field()).toHaveValue("30");
  });

  it("odd steps still move: a zero step stays put, a large step under the step is added as is", () => {
    const onValueChange = vi.fn();
    render(
      <>
        <NumberInput label="Zero" defaultValue={5} step={0} onValueChange={onValueChange} />
        <NumberInput label="Small" defaultValue={10} step={2} largeStep={1} />
      </>,
    );
    fireEvent.keyDown(screen.getByRole("spinbutton", { name: "Zero" }), { key: "ArrowUp" });
    expect(screen.getByRole("spinbutton", { name: "Zero" })).toHaveValue("5");
    expect(onValueChange).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole("spinbutton", { name: "Small" }), { key: "PageUp" });
    expect(screen.getByRole("spinbutton", { name: "Small" })).toHaveValue("11");
  });

  it("names the buttons from labels, and the older single props still work", () => {
    render(
      <>
        <NumberInput label="Reps" labels={{ increment: "Mehr", decrement: "Weniger" }} />
        <NumberInput label="Sets" incrementLabel="Plus" labels={{ increment: "Mehr" }} />
      </>,
    );
    expect(screen.getByRole("button", { name: "Mehr" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Weniger" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Plus" })).toBeInTheDocument();
  });

  it("sides: − before the value, + after it, the value centred", () => {
    render(<NumberInput label="Reps" defaultValue={8} stepperPlacement="sides" endContent={<span>reps</span>} />);
    const wrapper = field().parentElement!;
    expect(wrapper).toHaveAttribute("data-stepper-placement", "sides");
    const order = Array.from(wrapper.children).map((node) => node.tagName === "INPUT" ? "INPUT" : (node.getAttribute("aria-label") ?? node.textContent));
    expect(order).toEqual(["Decrease", "", "INPUT", "reps", "", "Increase"]);
    expect(field()).toHaveClass("text-center");
    // With a unit beside it, the input hugs its text so value and unit are centred together.
    expect(field().style.width).toBe("calc(1ch + 2px)");
    expect(screen.getByRole("button", { name: "Increase" })).toHaveClass("size-11");
  });

  it("sides with hideStepper is a plain field", () => {
    render(<NumberInput label="Reps" stepperPlacement="sides" hideStepper />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(field()).not.toHaveClass("text-center");
  });

  describe("press and hold", () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    const press = (name: string) => fireEvent.pointerDown(screen.getByRole("button", { name }), { button: 0, pointerId: 1 });
    const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
    const now = () => Number(field().getAttribute("aria-valuenow"));

    it("steps once, waits, then repeats faster and faster", () => {
      render(<NumberInput label="Reps" defaultValue={0} min={0} max={1000} />);
      press("Increase");
      expect(field()).toHaveValue("1");
      wait(399);
      expect(field()).toHaveValue("1");
      wait(1);
      expect(field()).toHaveValue("2");
      // The first gap after the delay is the longest; a second later the repeats are twice as close,
      // still slow enough to let go on the right count.
      wait(149);
      expect(field()).toHaveValue("2");
      wait(1);
      expect(field()).toHaveValue("3");
      wait(1000);
      const after = now();
      wait(350);
      expect(now() - after).toBe(5);
      fireEvent.pointerUp(window);
      wait(1000);
      expect(now()).toBe(after + 5);
    });

    it("held for a while, moves by largeStep along round numbers", () => {
      render(<NumberInput label="Energy" defaultValue={1234} min={0} max={5000} step={1} largeStep={50} />);
      press("Increase");
      wait(2500);
      const before = now();
      expect(before).toBeLessThan(1350);
      wait(120 * 3);
      const after = now();
      expect(after % 50).toBe(0);
      expect(after).toBeGreaterThanOrEqual(before + 100);
      fireEvent.pointerUp(window);
    });

    it("stops at the bound, with the button disabled", () => {
      const onValueChange = vi.fn();
      render(<NumberInput label="Reps" defaultValue={7} max={10} onValueChange={onValueChange} />);
      press("Increase");
      wait(3000);
      expect(field()).toHaveValue("10");
      expect(screen.getByRole("button", { name: "Increase" })).toBeDisabled();
      expect(onValueChange).toHaveBeenCalledTimes(3);
    });

    it("from empty, keeps counting up from min", () => {
      render(<NumberInput label="Reps" min={0} max={50} />);
      press("Increase");
      expect(field()).toHaveValue("0");
      wait(2000);
      expect(now()).toBeGreaterThan(10);
      fireEvent.pointerUp(window);
    });

    it("follows props changed mid-hold: a lower max, then disabled", () => {
      const onValueChange = vi.fn();
      const { rerender } = render(<NumberInput label="Reps" defaultValue={0} min={0} max={100} onValueChange={onValueChange} />);
      press("Increase");
      wait(500);
      rerender(<NumberInput label="Reps" defaultValue={0} min={0} max={5} onValueChange={onValueChange} />);
      wait(1000);
      expect(field()).toHaveValue("5");
      fireEvent.pointerUp(window);
      press("Decrease");
      wait(500);
      rerender(<NumberInput label="Reps" defaultValue={0} min={0} max={5} onValueChange={onValueChange} isDisabled />);
      const calls = onValueChange.mock.calls.length;
      wait(1000);
      expect(onValueChange).toHaveBeenCalledTimes(calls);
    });

    it("stops when the pointer leaves the button or is cancelled", () => {
      render(<NumberInput label="Reps" defaultValue={0} />);
      press("Increase");
      wait(400);
      fireEvent.pointerLeave(screen.getByRole("button", { name: "Increase" }));
      wait(1000);
      expect(field()).toHaveValue("2");
      press("Decrease");
      fireEvent.pointerCancel(window);
      wait(1000);
      expect(field()).toHaveValue("1");
    });

    it("stops when the window loses focus", () => {
      render(<NumberInput label="Reps" defaultValue={0} />);
      press("Increase");
      fireEvent.blur(window);
      wait(2000);
      expect(field()).toHaveValue("1");
    });

    it("a right click does not step", () => {
      render(<NumberInput label="Reps" defaultValue={0} />);
      fireEvent.pointerDown(screen.getByRole("button", { name: "Increase" }), { button: 2 });
      wait(1000);
      expect(field()).toHaveValue("0");
    });
  });
});
