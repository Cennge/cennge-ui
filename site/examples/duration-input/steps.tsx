"use client";

import { useState } from "react";
import { DurationInput } from "cennge-ui";

export default function Steps() {
  const [rest, setRest] = useState<number | null>(90);

  return (
    <div className="flex w-full max-w-64 flex-col gap-2">
      <DurationInput
        label="Rest timer"
        value={rest}
        onValueChange={setRest}
        step={15}
        min={15}
        max={300}
        stepperPlacement="sides"
      />
      <p className="text-sm text-muted tabular-nums">value: {rest === null ? "null" : `${rest} s`}</p>
    </div>
  );
}
