"use client";

import { useEffect, useState } from "react";
import { Timer, type TimerState } from "cennge-ui";

const key = "fasting-timer";

function saved(): TimerState | undefined {
  try {
    const text = localStorage.getItem(key);
    return text ? (JSON.parse(text) as TimerState) : undefined;
  } catch {
    return undefined;
  }
}

export default function FastAcrossReloads() {
  // The server has no localStorage: read it after mount, so the first render matches the server's HTML,
  // then mount the timer again with what was saved.
  const [initial, setInitial] = useState<{ state: TimerState | undefined } | null>(null);
  useEffect(() => setInitial({ state: saved() }), []);

  return (
    <Timer
      key={initial ? "saved" : "server"}
      duration={16 * 3600}
      label="Fast"
      adjustStep={null}
      defaultState={initial?.state}
      onStateChange={(state) => {
        try {
          localStorage.setItem(key, JSON.stringify(state));
        } catch {
          // Private windows may refuse storage; the timer still runs.
        }
      }}
    />
  );
}
