"use client";

import { useState } from "react";
import { QuickAdd } from "cennge-ui";

const sets = [
  { key: "8", label: "8 reps", description: "60 kg" },
  { key: "10", label: "10 reps", description: "60 kg" },
  { key: "12", label: "12 reps", description: "55 kg" },
];

export default function BenchPress() {
  const [logged, setLogged] = useState<string[]>([]);

  return (
    <div className="flex w-full max-w-sm flex-col gap-3">
      <QuickAdd
        label="Bench press"
        radius="full"
        color="success"
        items={sets}
        onAdd={(set) => setLogged((items) => [...items, set.label])}
        onUndo={() => setLogged((items) => items.slice(0, -1))}
        undoTimeout={8000}
      />
      <ol className="list-inside list-decimal text-sm text-muted tabular-nums">
        {logged.map((set, index) => (
          <li key={index}>{set}</li>
        ))}
      </ol>
    </div>
  );
}
