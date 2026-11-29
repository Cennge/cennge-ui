"use client";

import { Button, Timer, formatTimerTime, useTimer } from "cennge-ui";

export default function RestInABar() {
  const rest = useTimer({ duration: 60 });

  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-5">
      <Timer timer={rest} label="Rest" size="sm" hideControls />
      <div className="flex w-full items-center justify-between gap-3 rounded-large bg-surface-2 px-4 py-2.5">
        <span className="text-sm">
          Next set in <span className="font-semibold tabular-nums">{formatTimerTime(Math.ceil(rest.remaining ?? 0))}</span>
        </span>
        <div className="flex gap-2">
          <Button size="sm" variant="flat" onClick={() => rest.adjustBy(30)}>
            +30 s
          </Button>
          <Button size="sm" color="primary" onClick={rest.toggle}>
            {rest.isRunning ? "Pause" : "Start"}
          </Button>
        </div>
      </div>
    </div>
  );
}
