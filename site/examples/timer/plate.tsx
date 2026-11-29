"use client";

import { useState } from "react";
import { Button, Timer, useTimer } from "cennge-ui";

const sets = [
  { weight: 80, reps: 8 },
  { weight: 80, reps: 8 },
  { weight: 82.5, reps: 6 },
  { weight: 82.5, reps: 6 },
];

export default function TimerPlate() {
  const [done, setDone] = useState(1);
  const rest = useTimer({ duration: 90, vibrate: true });

  return (
    <div className="flex w-full flex-wrap items-center justify-center gap-x-14 gap-y-8">
      <div className="flex w-full max-w-60 flex-col gap-3">
        <p className="text-sm font-semibold">Bench press</p>
        <ol className="flex flex-col gap-1.5 text-sm tabular-nums">
          {sets.map((set, i) => (
            <li key={i} className={`flex justify-between rounded-small px-2.5 py-1.5 ${i < done ? "bg-surface-3" : "text-muted"}`}>
              <span>Set {i + 1}</span>
              <span>
                {set.weight} kg × {set.reps}
              </span>
            </li>
          ))}
        </ol>
        <Button
          variant="flat"
          isDisabled={done === sets.length}
          onClick={() => {
            setDone((count) => count + 1);
            // Logging a set starts the rest from the top.
            rest.reset();
            rest.start();
          }}
        >
          Log set {Math.min(done + 1, sets.length)}
        </Button>
      </div>
      <Timer timer={rest} label="Rest" />
    </div>
  );
}
