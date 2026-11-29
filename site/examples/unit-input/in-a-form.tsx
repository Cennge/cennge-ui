"use client";

import { useState } from "react";
import { Button, UnitInput } from "cennge-ui";

export default function CoffeeForm() {
  const [submitted, setSubmitted] = useState("");

  return (
    <form
      className="flex w-full max-w-80 flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        setSubmitted(JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))));
      }}
    >
      <UnitInput
        label="Coffee"
        name="amount"
        unitName="unit"
        units={[
          { value: "ml", factor: 1, step: 10 },
          { value: "fl oz", factor: 29.5735295625, step: 0.5 },
        ]}
        defaultValue={240}
        min={0}
      />
      <Button type="submit" className="self-start">
        Log
      </Button>
      {submitted ? <p className="font-mono text-[13px] text-muted">submitted: {submitted}</p> : null}
    </form>
  );
}
