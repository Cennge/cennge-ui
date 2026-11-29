"use client";

import { UnitInput } from "cennge-ui";

export default function Plates() {
  return (
    <div className="w-full max-w-sm">
      <UnitInput
        label="Deadlift"
        units={[
          { value: "kg", factor: 1, step: 2.5, max: 300 },
          { value: "lb", factor: 0.45359237, step: 5, max: 660 },
        ]}
        defaultValue={140}
        min={0}
        description="Plates of 2.5 kg or 5 lb"
      />
    </div>
  );
}
