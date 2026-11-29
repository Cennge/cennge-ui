"use client";

import { UnitInput } from "cennge-ui";

export default function LogASet() {
  return (
    <div className="grid w-full max-w-sm grid-cols-2 gap-3">
      <UnitInput
        label="Weight"
        stepperPlacement="sides"
        units={[
          { value: "kg", factor: 1, step: 2.5 },
          { value: "lb", factor: 0.45359237, step: 5 },
        ]}
        defaultValue={60}
        min={0}
        max={500}
      />
      <UnitInput label="Reps" stepperPlacement="sides" units={["reps"]} defaultValue={8} min={1} max={50} />
    </div>
  );
}
