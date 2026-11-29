import { useState } from "react";
import { QuickAdd, QuickAddAction, type QuickAddItem } from "cennge-ui";

const water: QuickAddItem[] = [
  { key: "150", label: "150 ml", description: "Cup" },
  { key: "250", label: "250 ml", description: "Glass" },
  { key: "330", label: "330 ml", description: "Can" },
  { key: "500", label: "500 ml", description: "Bottle" },
  { key: "750", label: "750 ml", description: "Flask" },
  { key: "1000", label: "1 L", description: "Jug" },
];
const amounts: Record<string, number> = { "150": 150, "250": 250, "330": 330, "500": 500, "750": 750, "1000": 1000 };

function CupIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9Z" />
      <path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H17M8 3v3M12 3v3" />
    </svg>
  );
}

const food: QuickAddItem[] = [
  { key: "coffee", label: "Coffee", description: "5 kcal", icon: <CupIcon /> },
  { key: "oatmeal", label: "Oatmeal", description: "320 kcal" },
  { key: "banana", label: "Banana", description: "105 kcal" },
  { key: "shake", label: "Protein shake", description: "160 kcal" },
  { key: "yesterday", label: "Same as yesterday", description: "1,840 kcal" },
  { key: "dinner", label: "Last dinner", description: "Nothing logged", isDisabled: true },
];

export default function QuickAddFixture() {
  const [ml, setMl] = useState(750);
  const [log, setLog] = useState<string[]>([]);
  const [custom, setCustom] = useState(0);

  return (
    <>
      <section className="flex max-w-md flex-col gap-2">
        <QuickAdd
          label="Water"
          items={water}
          onAdd={(item) => setMl((value) => value + amounts[item.key]!)}
          onUndo={(item) => setMl((value) => value - amounts[item.key]!)}
        >
          <QuickAddAction onClick={() => setCustom((count) => count + 1)}>Custom…</QuickAddAction>
        </QuickAdd>
        <p className="text-sm text-muted">
          Today: <span data-testid="water-total">{ml}</span> ml · custom opened <span data-testid="custom">{custom}</span>
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <QuickAdd
          aria-label="Breakfast"
          layout="grid"
          items={food}
          onAdd={(item) => setLog((entries) => [...entries, item.key])}
          size="lg"
        />
        <p className="text-sm text-muted">
          log: <span data-testid="food-log">{log.join(",")}</span>
        </p>
      </section>

      <QuickAdd
        aria-label="Sets"
        size="sm"
        radius="full"
        color="success"
        items={[
          { key: "set-8", label: "8 reps", description: "60 kg" },
          { key: "set-10", label: "10 reps", description: "60 kg" },
          { key: "set-12", label: "12 reps", description: "55 kg" },
        ]}
        onAdd={() => {}}
        onUndo={() => {}}
      />
    </>
  );
}
