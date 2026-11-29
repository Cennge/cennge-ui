"use client";

import { DurationInput } from "cennge-ui";

export default function WorkoutLog() {
  return (
    <div className="grid w-full max-w-lg gap-5 sm:grid-cols-2">
      <DurationInput label="Plank" defaultValue={90} step={15} max={600} description="Up to 10 minutes" />
      <DurationInput
        label="Rest between sets"
        defaultValue={120}
        step={15}
        min={15}
        max={300}
        stepperPlacement="sides"
      />
      <DurationInput label="Run" format="h:mm:ss" defaultValue={1925} hideStepper />
      <DurationInput label="Sleep" format="h:mm" defaultValue={7.5 * 3600} step={900} />
    </div>
  );
}
