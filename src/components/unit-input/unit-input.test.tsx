import { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Form } from "../form";
import { UnitInput, convertUnit, type UnitOption } from "./unit-input";

const field = () => screen.getByRole("spinbutton");
const weight: UnitOption[] = [
  { value: "kg", factor: 1, step: 0.5 },
  { value: "lb", factor: 0.45359237, step: 1 },
];

describe("UnitInput", () => {
  it("shows a single unit as a suffix and speaks the value with its long name", () => {
    render(<UnitInput label="Water" units={["ml"]} defaultValue={250} />);
    expect(field()).toHaveValue("250");
    expect(field()).toHaveAttribute("aria-valuetext", "250 milliliters");
    expect(screen.getByText("ml")).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByRole("radiogroup")).toBeNull();
  });

  it("falls back to the label for units Intl has no name for", () => {
    render(<UnitInput label="Coffee" units={[{ value: "cup", label: "cups" }]} defaultValue={2} />);
    expect(field()).toHaveAttribute("aria-valuetext", "2 cups");
  });

  it("says the value in the provider's locale and through labels", () => {
    render(
      <UnitInput
        label="Порции"
        locale="ru-RU"
        units={[{ value: "portion", label: "порц." }]}
        defaultValue={1.5}
        step={0.5}
        labels={{ valueWithUnit: (value, unit) => `${value} ${unit === "порц." ? "порции" : unit}` }}
      />,
    );
    expect(field()).toHaveAttribute("aria-valuetext", "1,5 порции");
  });

  it("speaks a known unit in the locale's words", () => {
    render(<UnitInput label="Вес" locale="ru-RU" units={["kg"]} defaultValue={80} />);
    // The exact plural form depends on the ICU data of the runtime.
    expect(field().getAttribute("aria-valuetext")).toMatch(/^80 килограмм/);
  });

  it("two units are a radio group named after the field, with one tab stop", () => {
    render(<UnitInput label="Weight" units={weight} defaultValue={80} />);
    const group = screen.getByRole("radiogroup", { name: "Weight Unit" });
    const [kg, lb] = screen.getAllByRole("radio");
    expect(group).toContainElement(kg!);
    expect(kg).toHaveAccessibleName("kg");
    expect(kg).toHaveAttribute("aria-checked", "true");
    expect(kg).toHaveAttribute("tabindex", "0");
    expect(lb).toHaveAttribute("aria-checked", "false");
    expect(lb).toHaveAttribute("tabindex", "-1");
  });

  it("converts on switch, rounded to the new unit's step, and restores the number on the way back", () => {
    const onValueChange = vi.fn();
    const onUnitChange = vi.fn();
    render(<UnitInput label="Weight" units={weight} defaultValue={80} onValueChange={onValueChange} onUnitChange={onUnitChange} />);
    fireEvent.click(screen.getByRole("radio", { name: "lb" }));
    expect(onUnitChange).toHaveBeenLastCalledWith("lb");
    expect(onValueChange).toHaveBeenLastCalledWith(176);
    expect(field()).toHaveValue("176");
    expect(field()).toHaveAttribute("aria-valuetext", "176 pounds");
    fireEvent.click(screen.getByRole("radio", { name: "kg" }));
    // Not 79.8: the conversion starts again from the 80 that was entered.
    expect(field()).toHaveValue("80");
  });

  it("an edit becomes the new starting point for conversions", () => {
    render(<UnitInput label="Weight" units={weight} defaultValue={80} />);
    fireEvent.click(screen.getByRole("radio", { name: "lb" }));
    fireEvent.change(field(), { target: { value: "200" } });
    fireEvent.blur(field());
    fireEvent.click(screen.getByRole("radio", { name: "kg" }));
    // 90.72 kg, on the 0.5 kg step.
    expect(field()).toHaveValue("90.5");
  });

  it("arrow keys move along the switch and choose, like radio buttons", () => {
    const onUnitChange = vi.fn();
    render(<UnitInput label="Weight" units={weight} defaultValue={80} onUnitChange={onUnitChange} />);
    const kg = screen.getByRole("radio", { name: "kg" });
    kg.focus();
    fireEvent.keyDown(kg, { key: "ArrowRight" });
    expect(onUnitChange).toHaveBeenLastCalledWith("lb");
    expect(screen.getByRole("radio", { name: "lb" })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole("radio", { name: "lb" }), { key: "ArrowRight" });
    expect(screen.getByRole("radio", { name: "kg" })).toHaveFocus();
    expect(screen.getByRole("radio", { name: "kg" })).toHaveAttribute("aria-checked", "true");
  });

  it("keeps the number when the units have no factors, or conversion is off", () => {
    const { unmount } = render(<UnitInput label="Rice" units={["g", "portions"]} defaultValue={150} />);
    fireEvent.click(screen.getByRole("radio", { name: "portions" }));
    expect(field()).toHaveValue("150");
    unmount();
    render(<UnitInput label="Weight" units={weight} defaultValue={80} convertOnUnitChange={false} />);
    fireEvent.click(screen.getByRole("radio", { name: "lb" }));
    expect(field()).toHaveValue("80");
  });

  it("a number typed in a unit without a factor is converted from where it was switched to", () => {
    const units = [{ value: "g", factor: 1 }, { value: "oz", factor: 28.349523125, step: 0.1 }, { value: "portion" }];
    render(<UnitInput label="Rice" units={units} defaultValue={1} defaultUnit="portion" />);
    fireEvent.change(field(), { target: { value: "150" } });
    fireEvent.blur(field());
    fireEvent.click(screen.getByRole("radio", { name: "g" }));
    expect(field()).toHaveValue("150");
    fireEvent.click(screen.getByRole("radio", { name: "oz" }));
    expect(field()).toHaveValue("5.3");
  });

  it("uses the chosen unit's step and bounds, and clamps a conversion to them", () => {
    render(
      <UnitInput
        label="Weight"
        units={[
          { value: "kg", factor: 1, step: 2.5, max: 300 },
          { value: "lb", factor: 0.45359237, step: 5, max: 660 },
        ]}
        defaultValue={300}
      />,
    );
    fireEvent.keyDown(field(), { key: "ArrowDown" });
    expect(field()).toHaveValue("297.5");
    fireEvent.keyDown(field(), { key: "ArrowUp" });
    fireEvent.click(screen.getByRole("radio", { name: "lb" }));
    // 300 kg is 661.4 lb: past the max in pounds.
    expect(field()).toHaveValue("660");
    expect(field()).toHaveAttribute("aria-valuemax", "660");
    fireEvent.keyDown(field(), { key: "ArrowDown" });
    expect(field()).toHaveValue("655");
  });

  it("more than three units are a native menu named Unit", () => {
    const onUnitChange = vi.fn();
    render(
      <UnitInput
        label="Distance"
        units={[
          { value: "km", factor: 1000, step: 0.1 },
          { value: "mi", factor: 1609.344, step: 0.1 },
          { value: "m", factor: 1 },
          { value: "yd", factor: 0.9144 },
        ]}
        defaultValue={5}
        onUnitChange={onUnitChange}
      />,
    );
    const menu = screen.getByRole("combobox", { name: "Distance Unit" });
    expect(menu).toHaveValue("km");
    fireEvent.change(menu, { target: { value: "mi" } });
    expect(onUnitChange).toHaveBeenLastCalledWith("mi");
    expect(field()).toHaveValue("3.1");
    expect(field()).toHaveAttribute("aria-valuetext", "3.1 miles");
  });

  it("works with both value and unit controlled", () => {
    function Controlled() {
      const [value, setValue] = useState<number | null>(80);
      const [unit, setUnit] = useState("kg");
      return (
        <>
          <UnitInput label="Weight" units={weight} value={value} onValueChange={setValue} unit={unit} onUnitChange={setUnit} />
          <output data-testid="out">{`${value} ${unit}`}</output>
        </>
      );
    }
    render(<Controlled />);
    fireEvent.click(screen.getByRole("radio", { name: "lb" }));
    expect(screen.getByTestId("out")).toHaveTextContent("176 lb");
    fireEvent.click(screen.getByRole("radio", { name: "kg" }));
    expect(screen.getByTestId("out")).toHaveTextContent("80 kg");
  });

  it("an app that changes the unit itself is not second-guessed", () => {
    const { rerender } = render(<UnitInput label="Weight" units={weight} value={176} unit="lb" />);
    rerender(<UnitInput label="Weight" units={weight} value={80} unit="kg" />);
    expect(field()).toHaveValue("80");
    expect(field()).toHaveAttribute("aria-valuetext", "80 kilograms");
  });

  it("submits the number under name and the unit under unitName", () => {
    const { container } = render(
      <form>
        <UnitInput label="Weight" units={weight} defaultValue={80} name="weight" unitName="weightUnit" />
      </form>,
    );
    fireEvent.click(screen.getByRole("radio", { name: "lb" }));
    const data = Object.fromEntries(new FormData(container.querySelector("form")!));
    expect(data).toEqual({ weight: "176", weightUnit: "lb" });
  });

  it("locks the unit when the field is disabled or read-only", () => {
    const onUnitChange = vi.fn();
    const { rerender } = render(<UnitInput label="Weight" units={weight} defaultValue={80} isReadOnly onUnitChange={onUnitChange} />);
    for (const radio of screen.getAllByRole("radio")) expect(radio).toBeDisabled();
    fireEvent.click(screen.getByRole("radio", { name: "lb" }));
    expect(onUnitChange).not.toHaveBeenCalled();
    rerender(<UnitInput label="Weight" units={[...weight, "st", "oz"]} defaultValue={80} isDisabled onUnitChange={onUnitChange} />);
    expect(screen.getByRole("combobox", { name: "Weight Unit" })).toBeDisabled();
  });

  it("translates the switch's name and the stepper buttons with one labels object", () => {
    render(<UnitInput label="Вес" units={weight} labels={{ unit: "Единица", increment: "Больше", decrement: "Меньше" }} />);
    expect(screen.getByRole("radiogroup", { name: "Вес Единица" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Больше" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Меньше" })).toBeInTheDocument();
  });

  it("lands a conversion on the new unit's step", () => {
    render(
      <UnitInput
        label="Squat"
        units={[
          { value: "kg", factor: 1, step: 2.5 },
          { value: "lb", factor: 0.45359237, step: 5 },
        ]}
        defaultValue={60}
      />,
    );
    // 132.3 lb is no plate weight: 130.
    fireEvent.click(screen.getByRole("radio", { name: "lb" }));
    expect(field()).toHaveValue("130");
    fireEvent.click(screen.getByRole("radio", { name: "kg" }));
    expect(field()).toHaveValue("60");
  });

  it("shows -0 nowhere", () => {
    render(<UnitInput label="Change" units={[{ value: "kg", factor: 1 }, { value: "lb", factor: 0.45359237 }]} defaultValue={-0.4} defaultUnit="lb" />);
    fireEvent.click(screen.getByRole("radio", { name: "kg" }));
    expect(field()).toHaveValue("0");
    expect(field()).toHaveAttribute("aria-valuetext", "0 kilograms");
  });

  it("a switch that does not convert still keeps the number within the new unit's bounds", () => {
    const onValueChange = vi.fn();
    render(
      <UnitInput
        label="Weight"
        units={[
          { value: "kg", factor: 1, max: 300 },
          { value: "lb", factor: 0.45359237, max: 660 },
        ]}
        defaultValue={500}
        defaultUnit="lb"
        convertOnUnitChange={false}
        onValueChange={onValueChange}
      />,
    );
    fireEvent.click(screen.getByRole("radio", { name: "kg" }));
    expect(field()).toHaveValue("300");
    expect(onValueChange).toHaveBeenLastCalledWith(300);
  });

  it("with the unit controlled, the number waits for the app to change the unit", () => {
    const { rerender } = render(<UnitInput label="Weight" units={weight} unit="kg" defaultValue={80} />);
    fireEvent.click(screen.getByRole("radio", { name: "lb" }));
    // The app kept kg: so does the number.
    expect(field()).toHaveValue("80");
    expect(screen.getByRole("radio", { name: "kg" })).toHaveAttribute("aria-checked", "true");
    // The app accepts it later: the number follows.
    fireEvent.click(screen.getByRole("radio", { name: "lb" }));
    rerender(<UnitInput label="Weight" units={weight} unit="lb" defaultValue={80} />);
    expect(field()).toHaveValue("176");
    expect(field()).toHaveAttribute("aria-valuetext", "176 pounds");
  });

  it("says a converted number in a polite live region", () => {
    const { container } = render(<UnitInput label="Weight" units={weight} defaultValue={80} labels={{ converted: (v) => `Now ${v}` }} />);
    const region = container.querySelector('[aria-live="polite"]')!;
    expect(region).toHaveTextContent("");
    fireEvent.click(screen.getByRole("radio", { name: "lb" }));
    expect(region).toHaveTextContent("Now 176 pounds");
    expect(screen.getByRole("radio", { name: "lb" })).toHaveAttribute("aria-controls", field().id);
  });

  it("an empty field still tells screen readers its unit", () => {
    render(<UnitInput label="Water" units={["ml"]} defaultValue={null} description="Today" />);
    expect(field()).not.toHaveAttribute("aria-valuetext");
    expect(field()).toHaveAccessibleDescription("milliliters Today");
    fireEvent.change(field(), { target: { value: "250" } });
    expect(field()).toHaveAccessibleDescription("Today");
  });

  it("names the unit control from aria-label when there is no label", () => {
    render(<UnitInput aria-label="Protein" units={["g", "oz"]} defaultValue={140} />);
    expect(screen.getByRole("radiogroup", { name: "Protein Unit" })).toBeInTheDocument();
  });

  it("in a Form, a unit switch clears the number's server error, and the unit's own error shows", () => {
    function Logged({ errors }: { errors: Record<string, string> }) {
      return (
        <Form validationErrors={errors}>
          <UnitInput label="Weight" name="w" unitName="u" units={weight} defaultValue={80} />
        </Form>
      );
    }
    const { rerender } = render(<Logged errors={{ w: "Too heavy" }} />);
    expect(screen.getByText("Too heavy")).toBeInTheDocument();
    act(() => {
      fireEvent.click(screen.getByRole("radio", { name: "lb" }));
    });
    expect(screen.queryByText("Too heavy")).toBeNull();
    rerender(<Logged errors={{ u: "Unsupported unit" }} />);
    expect(screen.getByText("Unsupported unit")).toBeInTheDocument();
    expect(field()).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("radiogroup")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("radiogroup")).toHaveAccessibleDescription("Unsupported unit");
    fireEvent.click(screen.getByRole("radio", { name: "kg" }));
    expect(screen.queryByText("Unsupported unit")).toBeNull();
  });

  it("forwards the ref to the input and passes the sides layout through", () => {
    let node: HTMLInputElement | null = null;
    render(
      <UnitInput
        ref={(n) => {
          node = n;
        }}
        label="Weight"
        units={["kg"]}
        stepperPlacement="sides"
      />,
    );
    expect(node).toBe(field());
    expect(field().parentElement).toHaveAttribute("data-stepper-placement", "sides");
  });
});

describe("convertUnit", () => {
  it("converts by factors and rounds", () => {
    expect(convertUnit(80, weight[0]!, weight[1]!, 1)).toBe(176.4);
    expect(convertUnit(250, { value: "ml", factor: 1 }, { value: "cup", factor: 236.5882365 }, 2)).toBe(1.06);
    expect(convertUnit(3, { value: "g" }, { value: "portion" })).toBe(3);
  });

  it("never returns -0", () => {
    expect(Object.is(convertUnit(-0.4, weight[1]!, weight[0]!, 0), 0)).toBe(true);
  });
});
