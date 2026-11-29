import { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { CenngeProvider } from "../../provider";
import { Dialog, DialogContent, DialogTitle } from "../dialog";
import { QuickAdd, QuickAddAction, useQuickAdd, type QuickAddItem } from "./quick-add";

const water: QuickAddItem[] = [
  { key: "250", label: "250 ml", description: "Glass" },
  { key: "500", label: "500 ml", description: "Bottle" },
  { key: "coffee", label: "Coffee", isDisabled: true },
];

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("QuickAdd", () => {
  it("is a group of buttons named by its label; a description is read after the label", () => {
    render(<QuickAdd label="Water" items={water} onAdd={() => {}} />);
    const group = screen.getByRole("group", { name: "Water" });
    const glass = screen.getByRole("button", { name: /^250 ml/ });
    expect(group).toContainElement(glass);
    expect(glass).toHaveAccessibleName("250 ml Glass");
    expect(screen.getByRole("button", { name: "Coffee" })).toBeDisabled();
  });

  it("a tap adds, shows a check and is announced; a quick second tap is ignored", () => {
    vi.useFakeTimers();
    const onAdd = vi.fn();
    render(<QuickAdd aria-label="Water" items={water} onAdd={onAdd} />);
    const glass = screen.getByRole("button", { name: /^250 ml/ });

    fireEvent.click(glass);
    expect(onAdd).toHaveBeenCalledWith(water[0]);
    expect(glass).toHaveAttribute("data-added");
    expect(screen.getByRole("status")).toHaveTextContent("Added 250 ml");

    fireEvent.click(glass); // a double tap
    expect(onAdd).toHaveBeenCalledTimes(1);
    // Another item is not held up by the first one's cooldown.
    fireEvent.click(screen.getByRole("button", { name: /^500 ml/ }));
    expect(onAdd).toHaveBeenCalledTimes(2);

    act(() => void vi.advanceTimersByTime(900));
    fireEvent.click(glass);
    expect(onAdd).toHaveBeenCalledTimes(3);
    act(() => void vi.advanceTimersByTime(1600));
    expect(glass).not.toHaveAttribute("data-added");
  });

  it("the same entry twice is announced twice: the text changes", () => {
    vi.useFakeTimers();
    render(<QuickAdd aria-label="Water" items={water} onAdd={() => {}} cooldown={0} />);
    const glass = screen.getByRole("button", { name: /^250 ml/ });
    fireEvent.click(glass);
    const first = screen.getByRole("status").textContent;
    fireEvent.click(glass);
    expect(screen.getByRole("status").textContent).not.toBe(first);
    expect(screen.getByRole("status").textContent?.trim()).toBe("Added 250 ml");
  });

  it("cooldown is yours to set", () => {
    vi.useFakeTimers();
    const onAdd = vi.fn();
    render(<QuickAdd aria-label="Water" items={water} onAdd={onAdd} cooldown={3000} />);
    const glass = screen.getByRole("button", { name: /^250 ml/ });
    fireEvent.click(glass);
    act(() => void vi.advanceTimersByTime(2000));
    fireEvent.click(glass);
    expect(onAdd).toHaveBeenCalledTimes(1);
    act(() => void vi.advanceTimersByTime(1100));
    fireEvent.click(glass);
    expect(onAdd).toHaveBeenCalledTimes(2);
  });

  it("disabled: nothing is added", () => {
    const onAdd = vi.fn();
    render(<QuickAdd aria-label="Water" items={water} onAdd={onAdd} isDisabled />);
    for (const button of screen.getAllByRole("button")) expect(button).toBeDisabled();
  });

  it("Undo: offered after an add, takes it back, and the chip can be tapped again at once", () => {
    vi.useFakeTimers();
    const onAdd = vi.fn();
    const onUndo = vi.fn();
    render(<QuickAdd aria-label="Water" items={water} onAdd={onAdd} onUndo={onUndo} />);
    expect(screen.queryByRole("button", { name: /undo/i })).toBeNull();

    const glass = screen.getByRole("button", { name: /^250 ml/ });
    fireEvent.click(glass);
    const undo = screen.getByRole("button", { name: "Undo 250 ml" });
    expect(undo).toHaveTextContent("Undo");
    undo.focus();
    fireEvent.click(undo);
    expect(onUndo).toHaveBeenCalledWith(water[0]);
    expect(screen.getByRole("status")).toHaveTextContent("Removed 250 ml");
    expect(screen.queryByRole("button", { name: "Undo 250 ml" })).toBeNull();
    expect(glass).not.toHaveAttribute("data-added");
    // Focus was on Undo: it returns to the chip instead of the page.
    expect(glass).toHaveFocus();

    fireEvent.click(glass);
    expect(onAdd).toHaveBeenCalledTimes(2);
  });

  it("Undo goes after undoTimeout, but waits while it has focus", () => {
    vi.useFakeTimers();
    render(<QuickAdd aria-label="Water" items={water} onAdd={() => {}} onUndo={() => {}} undoTimeout={2000} />);
    fireEvent.click(screen.getByRole("button", { name: /^250 ml/ }));
    act(() => void vi.advanceTimersByTime(1900));
    expect(screen.getByRole("button", { name: "Undo 250 ml" })).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(200));
    expect(screen.queryByRole("button", { name: "Undo 250 ml" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /^500 ml/ }));
    const undo = screen.getByRole("button", { name: "Undo 500 ml" });
    act(() => undo.focus());
    act(() => void vi.advanceTimersByTime(5000));
    expect(undo).toBeInTheDocument();
    // Escape closes it and puts focus back on the chip.
    fireEvent.keyDown(undo, { key: "Escape" });
    expect(screen.queryByRole("button", { name: "Undo 500 ml" })).toBeNull();
    expect(screen.getByRole("button", { name: /^500 ml/ })).toHaveFocus();
  });

  it("arrow keys, Home and End move along the chips and skip disabled ones; the action is reached too", () => {
    render(
      <QuickAdd aria-label="Water" items={water} onAdd={() => {}}>
        <QuickAddAction onClick={() => {}}>Custom…</QuickAddAction>
      </QuickAdd>,
    );
    const glass = screen.getByRole("button", { name: /^250 ml/ });
    const custom = screen.getByRole("button", { name: "Custom…" });
    glass.focus();
    fireEvent.keyDown(glass, { key: "ArrowRight" });
    expect(screen.getByRole("button", { name: /^500 ml/ })).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    expect(custom).toHaveFocus();
    fireEvent.keyDown(custom, { key: "Home" });
    expect(glass).toHaveFocus();
    fireEvent.keyDown(glass, { key: "ArrowLeft" });
    expect(glass).toHaveFocus();
    fireEvent.keyDown(glass, { key: "End" });
    expect(custom).toHaveFocus();
  });

  it("QuickAddAction is a plain button in the group, disabled with it", () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <QuickAdd aria-label="Water" items={water} onAdd={() => {}}>
        <QuickAddAction onClick={onClick}>Custom…</QuickAddAction>
      </QuickAdd>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Custom…" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status")).toHaveTextContent("");
    rerender(
      <QuickAdd aria-label="Water" items={water} onAdd={() => {}} isDisabled>
        <QuickAddAction onClick={onClick}>Custom…</QuickAddAction>
      </QuickAdd>,
    );
    expect(screen.getByRole("button", { name: "Custom…" })).toBeDisabled();
  });

  it("the words are yours; the grid takes a column count", () => {
    render(
      <QuickAdd
        aria-label="Вода"
        layout="grid"
        columns={2}
        items={[{ key: "250", label: "250 мл" }]}
        onAdd={() => {}}
        onUndo={() => {}}
        labels={{ added: (label) => `Добавлено: ${label}`, undo: "Отменить", undoItem: (label) => `Отменить ${label}` }}
      />,
    );
    const list = screen.getByRole("group", { name: "Вода" });
    expect(list.style.gridTemplateColumns).toBe("repeat(2, minmax(0, 1fr))");
    fireEvent.click(screen.getByRole("button", { name: "250 мл" }));
    expect(screen.getByRole("status")).toHaveTextContent("Добавлено: 250 мл");
    expect(screen.getByRole("button", { name: "Отменить 250 мл" })).toHaveTextContent("Отменить");
  });

  it("Undo waits while keyboard focus is anywhere in the group, and its time starts once focus leaves", () => {
    vi.useFakeTimers();
    render(
      <>
        <QuickAdd aria-label="Water" items={water} onAdd={() => {}} onUndo={() => {}} undoTimeout={2000} />
        <button type="button">Elsewhere</button>
      </>,
    );
    // A keyboard user: whatever has focus shows it.
    const matches = Element.prototype.matches;
    vi.spyOn(Element.prototype, "matches").mockImplementation(function (this: Element, selector: string) {
      return selector === ":focus-visible" ? this === document.activeElement : matches.call(this, selector);
    });
    const glass = screen.getByRole("button", { name: /^250 ml/ });
    act(() => glass.focus());
    fireEvent.click(glass); // Enter
    // On the way to Undo, past the other chips.
    act(() => screen.getByRole("button", { name: /^500 ml/ }).focus());
    act(() => void vi.advanceTimersByTime(10_000));
    expect(screen.getByRole("button", { name: "Undo 250 ml" })).toBeInTheDocument();
    act(() => screen.getByRole("button", { name: "Elsewhere" }).focus());
    act(() => void vi.advanceTimersByTime(1900));
    expect(screen.getByRole("button", { name: "Undo 250 ml" })).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(200));
    expect(screen.queryByRole("button", { name: "Undo 250 ml" })).toBeNull();
  });

  it("a held Enter logs once: its repeats do not click", () => {
    render(<QuickAdd aria-label="Water" items={water} onAdd={() => {}} />);
    const glass = screen.getByRole("button", { name: /^250 ml/ });
    expect(fireEvent.keyDown(glass, { key: "Enter" })).toBe(true);
    expect(fireEvent.keyDown(glass, { key: "Enter", repeat: true })).toBe(false); // default prevented
  });

  it("each entry logged pulses, even while the check shows; an ignored tap does not", () => {
    vi.useFakeTimers();
    render(<QuickAdd aria-label="Water" items={water} onAdd={() => {}} />);
    const glass = screen.getByRole("button", { name: /^250 ml/ });
    fireEvent.click(glass);
    expect(glass).toHaveAttribute("data-pulse");
    act(() => void vi.advanceTimersByTime(300));
    expect(glass).not.toHaveAttribute("data-pulse");
    fireEvent.click(glass); // inside the cooldown
    expect(glass).not.toHaveAttribute("data-pulse");
    act(() => void vi.advanceTimersByTime(600));
    fireEvent.click(glass); // counted, the check still showing
    expect(glass).toHaveAttribute("data-added");
    expect(glass).toHaveAttribute("data-pulse");
  });

  it("Escape on Undo closes Undo, not the dialog around it", () => {
    const onOpenChange = vi.fn();
    render(
      <Dialog isOpen onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogTitle>Log water</DialogTitle>
          <QuickAdd aria-label="Water" items={water} onAdd={() => {}} onUndo={() => {}} />
        </DialogContent>
      </Dialog>,
    );
    fireEvent.click(screen.getByRole("button", { name: /^250 ml/ }));
    const undo = screen.getByRole("button", { name: "Undo 250 ml" });
    act(() => undo.focus());
    fireEvent.keyDown(undo, { key: "Escape" });
    expect(screen.queryByRole("button", { name: "Undo 250 ml" })).toBeNull();
    expect(onOpenChange).not.toHaveBeenCalled();
    // Escape anywhere else still closes the dialog.
    fireEvent.keyDown(screen.getByRole("button", { name: /^250 ml/ }), { key: "Escape" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("after Undo, focus reaches a chip the app re-enables in onUndo", () => {
    function Yesterday() {
      const [used, setUsed] = useState(false);
      return (
        <QuickAdd
          aria-label="Meals"
          items={[{ key: "yesterday", label: "Same as yesterday", isDisabled: used }]}
          onAdd={() => setUsed(true)}
          onUndo={() => setUsed(false)}
        />
      );
    }
    render(<Yesterday />);
    const chip = screen.getByRole("button", { name: "Same as yesterday" });
    fireEvent.click(chip);
    expect(chip).toBeDisabled();
    const undo = screen.getByRole("button", { name: "Undo Same as yesterday" });
    act(() => undo.focus());
    fireEvent.click(undo);
    expect(chip).toBeEnabled();
    expect(chip).toHaveFocus();
  });

  it("when the chip has gone, focus goes to the next one, not to the page", () => {
    function Shrinking() {
      const [left, setLeft] = useState(water.slice(0, 2));
      return (
        <QuickAdd
          aria-label="Water"
          items={left}
          onAdd={(item) => setLeft((entries) => entries.filter((entry) => entry.key !== item.key))}
          onUndo={() => {}}
        />
      );
    }
    render(<Shrinking />);
    fireEvent.click(screen.getByRole("button", { name: /^250 ml/ }));
    const undo = screen.getByRole("button", { name: "Undo 250 ml" });
    act(() => undo.focus());
    fireEvent.keyDown(undo, { key: "Escape" });
    expect(screen.getByRole("button", { name: /^500 ml/ })).toHaveFocus();
  });

  it("useQuickAdd logs a custom amount like a chip: onAdd, the announcement and Undo", () => {
    const onAdd = vi.fn();
    const onUndo = vi.fn();
    const amount = { key: "custom-330", label: "330 ml" };
    function Custom() {
      const { add } = useQuickAdd();
      return <QuickAddAction onClick={() => add(amount)}>Custom…</QuickAddAction>;
    }
    render(
      <QuickAdd aria-label="Water" items={water} onAdd={onAdd} onUndo={onUndo}>
        <Custom />
      </QuickAdd>,
    );
    const custom = screen.getByRole("button", { name: "Custom…" });
    fireEvent.click(custom);
    fireEvent.click(custom); // a submitted amount is meant: no cooldown
    expect(onAdd).toHaveBeenCalledTimes(2);
    expect(onAdd).toHaveBeenCalledWith(amount);
    expect(screen.getByRole("status")).toHaveTextContent("Added 330 ml");
    const undo = screen.getByRole("button", { name: "Undo 330 ml" });
    act(() => undo.focus());
    fireEvent.click(undo);
    expect(onUndo).toHaveBeenCalledWith(amount);
    // No chip of its own: focus goes to the action at the end of the row.
    expect(custom).toHaveFocus();
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Custom />)).toThrow(/inside <QuickAdd>/);
  });

  it("Undo is disabled with the group", () => {
    const onUndo = vi.fn();
    const { rerender } = render(<QuickAdd aria-label="Water" items={water} onAdd={() => {}} onUndo={onUndo} />);
    fireEvent.click(screen.getByRole("button", { name: /^250 ml/ }));
    rerender(<QuickAdd aria-label="Water" items={water} onAdd={() => {}} onUndo={onUndo} isDisabled />);
    expect(screen.getByRole("button", { name: "Undo 250 ml" })).toBeDisabled();
  });

  it("undoTimeout={Infinity} keeps Undo; a cooldown that is not a number falls back to the default", () => {
    vi.useFakeTimers();
    const onAdd = vi.fn();
    render(
      <QuickAdd aria-label="Water" items={water} onAdd={onAdd} onUndo={() => {}} undoTimeout={Infinity} cooldown={Number.NaN} />,
    );
    const glass = screen.getByRole("button", { name: /^250 ml/ });
    fireEvent.click(glass);
    act(() => void vi.advanceTimersByTime(60_000));
    expect(screen.getByRole("button", { name: "Undo 250 ml" })).toBeInTheDocument();
    expect(glass).not.toHaveAttribute("data-added");
    fireEvent.click(glass);
    fireEvent.click(glass);
    expect(onAdd).toHaveBeenCalledTimes(2);
  });

  it("a clock set back after a tap does not block the chip", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-29T12:00:00"));
    const onAdd = vi.fn();
    render(<QuickAdd aria-label="Water" items={water} onAdd={onAdd} />);
    const glass = screen.getByRole("button", { name: /^250 ml/ });
    fireEvent.click(glass);
    vi.setSystemTime(new Date("2026-11-29T11:00:00"));
    act(() => void vi.advanceTimersByTime(2000));
    fireEvent.click(glass);
    expect(onAdd).toHaveBeenCalledTimes(2);
  });

  it("aria-describedby describes the group; the provider's colour tints the chips", () => {
    render(
      <CenngeProvider color="success">
        <p id="today">750 of 2,500 ml today</p>
        <QuickAdd aria-label="Water" aria-describedby="today" items={water} onAdd={() => {}} />
      </CenngeProvider>,
    );
    expect(screen.getByRole("group", { name: "Water" })).toHaveAccessibleDescription("750 of 2,500 ml today");
    expect(screen.getByRole("button", { name: /^250 ml/ }).className).toContain("data-[added]:bg-success-bg");
  });
});
