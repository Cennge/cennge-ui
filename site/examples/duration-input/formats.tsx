"use client";

import { DurationInput } from "cennge-ui";

export default function Formats() {
  return (
    <div className="grid w-full max-w-lg gap-5 sm:grid-cols-3">
      <DurationInput label="Wall sit" format="mm:ss" defaultValue={75} hideStepper />
      <DurationInput label="Bike ride" format="h:mm:ss" defaultValue={4520} hideStepper />
      <DurationInput label="Fast" format="h:mm" defaultValue={18 * 3600} hideStepper />
    </div>
  );
}
