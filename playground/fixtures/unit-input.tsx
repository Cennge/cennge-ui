import { useState } from "react";
import { UnitInput, type UnitOption } from "cennge-ui";

const weightUnits: UnitOption[] = [
  { value: "kg", factor: 1, step: 2.5, max: 300 },
  { value: "lb", factor: 0.45359237, step: 5, max: 660 },
];

const distanceUnits: UnitOption[] = [
  { value: "km", factor: 1000, step: 0.1 },
  { value: "mi", factor: 1609.344, step: 0.1 },
  { value: "m", factor: 1, step: 10, intlUnit: "meter" },
  { value: "yd", factor: 0.9144, step: 10 },
];

const coffeeUnits: UnitOption[] = [
  { value: "ml", factor: 1, step: 10 },
  { value: "fl oz", factor: 29.5735295625, step: 0.5 },
];

const energyUnits: UnitOption[] = [
  { value: "kcal", factor: 4.184 },
  { value: "kJ", factor: 1 },
];

export default function UnitInputFixture() {
  const [weight, setWeight] = useState<number | null>(80);
  const [unit, setUnit] = useState("kg");
  const [submitted, setSubmitted] = useState("");

  return (
    <>
      <UnitInput
        label="Body weight"
        units={[
          { value: "kg", factor: 1, step: 0.1 },
          { value: "lb", factor: 0.45359237, step: 0.1 },
        ]}
        value={weight}
        onValueChange={setWeight}
        unit={unit}
        onUnitChange={setUnit}
        min={0}
        hideStepper
      />
      <p>
        weight: <span data-testid="weight-value">{`${weight === null ? "null" : weight} ${unit}`}</span>
      </p>

      <UnitInput label="Water" units={["ml"]} defaultValue={250} min={0} max={5000} step={50} />

      <UnitInput
        label="Rice"
        units={[
          { value: "g", factor: 1 },
          { value: "oz", factor: 28.349523125, step: 0.1 },
          { value: "portion", label: "portions" },
        ]}
        defaultValue={150}
        min={0}
      />

      <UnitInput label="Run" units={distanceUnits} defaultValue={5} min={0} />

      {/* A logged set, for thumbs: plates of 2.5 kg or 5 lb. */}
      <div className="grid grid-cols-2 gap-3">
        <UnitInput label="Set weight" units={weightUnits} defaultValue={60} min={0} stepperPlacement="sides" />
        <UnitInput label="Reps" units={[{ value: "reps" }]} defaultValue={8} min={1} max={50} stepperPlacement="sides" />
      </div>
      {/* The same at the other sizes, a menu and a single unit side by side. */}
      <div className="grid grid-cols-2 gap-3">
        <UnitInput label="Squat" size="lg" units={weightUnits} defaultValue={142.5} min={0} stepperPlacement="sides" />
        <UnitInput label="Deadlift" size="lg" units={["kg"]} defaultValue={182.5} min={0} step={2.5} stepperPlacement="sides" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <UnitInput label="Curl" size="sm" units={weightUnits} defaultValue={17.5} min={0} stepperPlacement="sides" />
        <UnitInput label="Lunge" size="sm" units={["kg"]} defaultValue={42.5} min={0} step={2.5} stepperPlacement="sides" />
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))));
        }}
        className="flex flex-col gap-3"
      >
        <UnitInput label="Coffee" name="coffee" unitName="coffeeUnit" units={coffeeUnits} defaultValue={240} min={0} size="sm" />
        <button type="submit" className="self-start rounded-small bg-surface-4 px-3 py-1.5 text-sm">
          Submit
        </button>
      </form>
      <p>
        submitted: <span data-testid="submitted">{submitted}</span>
      </p>

      <UnitInput label="Energy" units={energyUnits} defaultValue={2100} size="lg" variant="bordered" radius="full" hideStepper />
      <UnitInput label="Yesterday" units={weightUnits} defaultValue={80} isReadOnly />
      <UnitInput label="Disabled" units={weightUnits} defaultValue={70} isDisabled />
    </>
  );
}
