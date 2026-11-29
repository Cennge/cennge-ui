"use client";

import { useState } from "react";
import { ProgressRing, QuickAdd, type QuickAddItem } from "cennge-ui";

const glasses: (QuickAddItem & { ml: number })[] = [
  { key: "150", label: "150 ml", description: "Cup", ml: 150 },
  { key: "250", label: "250 ml", description: "Glass", ml: 250 },
  { key: "330", label: "330 ml", description: "Can", ml: 330 },
  { key: "500", label: "500 ml", description: "Bottle", ml: 500 },
  { key: "750", label: "750 ml", description: "Flask", ml: 750 },
  { key: "1000", label: "1 L", description: "Jug", ml: 1000 },
];

const goal = 2500;
const ml = (item: QuickAddItem) => glasses.find((glass) => glass.key === item.key)?.ml ?? 0;

export default function QuickAddPlate() {
  const [total, setTotal] = useState(1250);

  return (
    <div className="flex w-full max-w-md flex-col items-center gap-6">
      <ProgressRing
        aria-label="Water today"
        value={total}
        max={goal}
        formatValue={(value, max) => `${value.toLocaleString("en-US")} of ${max.toLocaleString("en-US")} ml`}
        size="lg"
      >
        <span className="text-2xl font-semibold">{total.toLocaleString("en-US")}</span>
        <span className="text-xs text-muted">of {goal.toLocaleString("en-US")} ml</span>
      </ProgressRing>
      <QuickAdd
        label="Add water"
        items={glasses}
        onAdd={(item) => setTotal((value) => value + ml(item))}
        onUndo={(item) => setTotal((value) => value - ml(item))}
        className="w-full"
      />
    </div>
  );
}
