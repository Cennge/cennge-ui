"use client";

import { useState } from "react";
import { NumberInput } from "cennge-ui";

export default function EnergyGoal() {
  const [energy, setEnergy] = useState<number | null>(2000);

  return (
    <div className="flex w-full max-w-80 flex-col gap-2">
      <NumberInput
        label="Daily energy goal"
        value={energy}
        onValueChange={setEnergy}
        min={1200}
        max={4000}
        step={10}
        endContent={<span className="text-sm text-muted">kcal</span>}
        description="1,200 to 4,000 kcal"
      />
      <p className="font-mono text-[13px] text-muted">value: {String(energy)}</p>
    </div>
  );
}
