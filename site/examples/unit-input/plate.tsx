"use client";

import { useState } from "react";
import { UnitInput, type UnitOption } from "cennge-ui";

const bodyWeight: UnitOption[] = [
  { value: "kg", factor: 1, step: 0.1 },
  { value: "lb", factor: 0.45359237, step: 0.1 },
];

const water: UnitOption[] = [
  { value: "ml", factor: 1, step: 50 },
  { value: "fl oz", factor: 29.5735295625, step: 1 },
  { value: "cup", label: "cups", factor: 236.5882365, step: 0.25 },
];

export default function MorningLog() {
  const [weight, setWeight] = useState<number | null>(80);
  const [unit, setUnit] = useState("kg");

  return (
    <div className="flex w-full max-w-sm flex-col gap-5">
      <UnitInput
        label="Body weight"
        units={bodyWeight}
        value={weight}
        onValueChange={setWeight}
        unit={unit}
        onUnitChange={setUnit}
        min={0}
        hideStepper
        description={weight === null ? "Not logged yet" : `Saved as ${weight} ${unit}`}
      />
      <UnitInput label="Water" units={water} defaultValue={500} min={0} />
      <UnitInput label="Protein" units={["g"]} defaultValue={140} min={0} max={400} step={5} />
    </div>
  );
}
