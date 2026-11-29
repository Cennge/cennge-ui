"use client";

import { Button, Timer, useTimer } from "cennge-ui";

export default function TimerDigits() {
  const run = useTimer({ mode: "stopwatch" });

  return (
    <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-6">
      <Timer duration={90} label="Rest" size="sm" hideRing />
      <div className="flex flex-col items-center gap-3">
        <Timer timer={run} label="Run" hideControls />
        <Button size="sm" variant="flat" onClick={run.toggle}>
          {run.isRunning ? "Stop run" : "Start run"}
        </Button>
      </div>
    </div>
  );
}
