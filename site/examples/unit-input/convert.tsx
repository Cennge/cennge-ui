"use client";

import { useState } from "react";
import { UnitInput } from "cennge-ui";

export default function Water() {
  const [amount, setAmount] = useState<number | null>(500);
  const [unit, setUnit] = useState("ml");

  return (
    <div className="flex w-full max-w-sm flex-col gap-3">
      <UnitInput
        label="Water"
        units={[
          { value: "ml", factor: 1, step: 50 },
          { value: "cup", label: "cups", factor: 236.5882365, step: 0.25 },
        ]}
        value={amount}
        onValueChange={setAmount}
        unit={unit}
        onUnitChange={setUnit}
        min={0}
      />
      <p className="font-mono text-[13px] text-muted">
        value: {String(amount)}, unit: {unit}
      </p>
    </div>
  );
}
