"use client";

import { Timer } from "cennge-ui";

export default function TimerSizes() {
  return (
    <div className="flex flex-wrap items-end justify-center gap-x-12 gap-y-10">
      <Timer duration={45} label="Plank" size="sm" />
      <Timer duration={300} label="Warm-up" size="lg" />
    </div>
  );
}
