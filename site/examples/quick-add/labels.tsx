"use client";

import { QuickAdd } from "cennge-ui";

const drinks = [
  { key: "espresso", label: "Espresso" },
  { key: "tea", label: "Grüner Tee" },
  { key: "water", label: "Wasser, 0,5 L" },
];

export default function GermanLabels() {
  return (
    <QuickAdd
      label="Getränke"
      items={drinks}
      onAdd={() => {}}
      onUndo={() => {}}
      labels={{
        added: (label) => `${label} hinzugefügt`,
        undone: (label) => `${label} entfernt`,
        undo: "Rückgängig",
        undoItem: (label) => `${label} rückgängig machen`,
      }}
      className="w-full"
    />
  );
}
