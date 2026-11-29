"use client";

import { UnitInput } from "cennge-ui";

export default function Pickers() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-5">
      <UnitInput label="Sleep" units={[{ value: "h", label: "hours" }]} defaultValue={7.5} min={0} max={24} step={0.5} />
      <UnitInput
        label="Rice"
        units={[
          { value: "g", factor: 1, step: 5 },
          { value: "oz", factor: 28.349523125, step: 0.1 },
          { value: "portion", label: "portions", step: 0.5 },
        ]}
        defaultValue={150}
        min={0}
      />
      <UnitInput
        label="Run"
        units={[
          { value: "km", factor: 1000, step: 0.1 },
          { value: "mi", factor: 1609.344, step: 0.1 },
          { value: "m", factor: 1, step: 100, intlUnit: "meter" },
          { value: "yd", factor: 0.9144, step: 100 },
        ]}
        defaultValue={5}
        min={0}
      />
    </div>
  );
}
