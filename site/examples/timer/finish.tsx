"use client";

import { useState } from "react";
import { Timer } from "cennge-ui";

export default function IntervalFinish() {
  const [rounds, setRounds] = useState(0);

  return (
    <div className="flex flex-col items-center gap-3">
      <Timer duration={20} label="Sprint" color="success" vibrate onFinish={() => setRounds((count) => count + 1)} />
      <p className="text-sm text-muted tabular-nums">Sprints done: {rounds} of 8</p>
    </div>
  );
}
