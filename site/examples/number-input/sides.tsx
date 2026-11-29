"use client";

import { NumberInput } from "cennge-ui";

export default function LogASet() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-5">
      <div className="grid grid-cols-2 gap-3">
        <NumberInput
          label="Weight"
          stepperPlacement="sides"
          defaultValue={60}
          min={0}
          max={500}
          step={2.5}
          formatOptions={{ style: "unit", unit: "kilogram" }}
        />
        <NumberInput
          label="Reps"
          stepperPlacement="sides"
          defaultValue={8}
          min={1}
          max={50}
          endContent={<span className="text-sm text-muted">reps</span>}
        />
      </div>
      <NumberInput
        label="Water"
        stepperPlacement="sides"
        size="lg"
        radius="full"
        defaultValue={250}
        min={0}
        max={2000}
        step={50}
        formatOptions={{ style: "unit", unit: "milliliter" }}
      />
    </div>
  );
}
