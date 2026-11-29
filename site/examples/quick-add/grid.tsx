"use client";

import { useState } from "react";
import { QuickAdd, type QuickAddItem } from "cennge-ui";

function CupIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9Z" />
      <path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H17M8 3v3M12 3v3" />
    </svg>
  );
}

const breakfast: QuickAddItem[] = [
  { key: "coffee", label: "Coffee", description: "5 kcal", icon: <CupIcon /> },
  { key: "oatmeal", label: "Oatmeal", description: "320 kcal" },
  { key: "banana", label: "Banana", description: "105 kcal" },
  { key: "shake", label: "Protein shake", description: "160 kcal" },
  { key: "yesterday", label: "Same as yesterday", description: "1,840 kcal" },
  { key: "dinner", label: "Last dinner", description: "Nothing logged", isDisabled: true },
];

export default function Breakfast() {
  const [log, setLog] = useState<string[]>([]);

  return (
    <div className="flex w-full max-w-xl flex-col gap-3">
      <QuickAdd label="Breakfast" layout="grid" size="lg" items={breakfast} onAdd={(item) => setLog((items) => [...items, item.label])} />
      <p className="text-sm text-muted">{log.length ? `Logged: ${log.join(", ")}` : "Nothing logged yet."}</p>
    </div>
  );
}
