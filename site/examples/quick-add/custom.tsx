"use client";

import { useState, type FormEvent } from "react";
import {
  Button,
  NumberInput,
  Popover,
  PopoverContent,
  PopoverTrigger,
  QuickAdd,
  QuickAddAction,
  useQuickAdd,
  type QuickAddItem,
} from "cennge-ui";

type Drink = QuickAddItem & { ml: number };

const glasses: Drink[] = [
  { key: "250", label: "250 ml", ml: 250 },
  { key: "500", label: "500 ml", ml: 500 },
];

/** Inside QuickAdd, so the amount is announced and offered for Undo like a chip. */
function CustomAmount() {
  const { add } = useQuickAdd();
  const [isOpen, setOpen] = useState(false);
  const [amount, setAmount] = useState<number | null>(330);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (amount) {
      const drink: Drink = { key: `custom-${amount}`, label: `${amount.toLocaleString("en-US")} ml`, ml: amount };
      add(drink);
    }
    setOpen(false);
  }

  return (
    <Popover isOpen={isOpen} onOpenChange={setOpen}>
      <PopoverTrigger>
        <QuickAddAction>Custom…</QuickAddAction>
      </PopoverTrigger>
      <PopoverContent align="start" aria-label="Custom amount" className="w-60">
        <form onSubmit={submit} className="flex flex-col gap-3">
          <NumberInput label="Amount" value={amount} onValueChange={setAmount} min={1} max={3000} step={50} endContent="ml" />
          <Button type="submit" color="primary" size="sm">
            Add
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}

export default function CustomAmountExample() {
  const [total, setTotal] = useState(0);

  return (
    <div className="flex w-full max-w-sm flex-col gap-3">
      <QuickAdd
        label="Water"
        items={glasses}
        onAdd={(item) => setTotal((value) => value + (item as Drink).ml)}
        onUndo={(item) => setTotal((value) => value - (item as Drink).ml)}
      >
        <CustomAmount />
      </QuickAdd>
      <p className="text-sm text-muted tabular-nums">Today: {total.toLocaleString("en-US")} ml</p>
    </div>
  );
}
