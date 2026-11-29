import { useState } from "react";
import { Timer, type TimerState } from "cennge-ui";

const restKey = "fixture-timer-rest";

function readRest(): TimerState | undefined {
  try {
    const saved = localStorage.getItem(restKey);
    return saved ? (JSON.parse(saved) as TimerState) : undefined;
  } catch {
    return undefined;
  }
}

export default function TimerFixture() {
  // The rest timer keeps its state in localStorage, so it survives a reload as an app's would.
  const [saved] = useState(readRest);
  const [status, setStatus] = useState(saved?.status ?? "idle");
  const [finished, setFinished] = useState(0);

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col items-center gap-2">
        <Timer
          duration={90}
          label="Rest"
          vibrate
          defaultState={saved}
          onStateChange={(next) => {
            setStatus(next.status);
            localStorage.setItem(restKey, JSON.stringify(next));
          }}
        />
        <p className="text-xs text-muted">
          status: <span data-testid="rest-status">{status}</span>
        </p>
      </section>

      <section className="flex flex-wrap items-start justify-center gap-10">
        <div className="flex flex-col items-center gap-2">
          <Timer duration={3} label="Squat set" size="sm" color="success" onFinish={() => setFinished((count) => count + 1)} />
          <p className="text-xs text-muted">
            finished: <span data-testid="set-finished">{finished}</span>
          </p>
        </div>
        <Timer mode="stopwatch" precision="tenths" label="Plank" />
      </section>
    </div>
  );
}
