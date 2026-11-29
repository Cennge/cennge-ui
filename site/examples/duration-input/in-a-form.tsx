"use client";

import { useState } from "react";
import { Button, DurationInput, Form } from "cennge-ui";

export default function SleepForm() {
  const [submitted, setSubmitted] = useState("");

  return (
    <Form
      className="flex w-full max-w-80 flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        setSubmitted(JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))));
      }}
    >
      <DurationInput
        label="Time asleep"
        name="sleep"
        format="h:mm"
        step={900}
        max={16 * 3600}
        isRequired
        description="Type 7h 45 or 7:45"
      />
      <Button type="submit" className="self-start">
        Log sleep
      </Button>
      {submitted ? <p className="font-mono text-[13px] text-muted">submitted: {submitted}</p> : null}
    </Form>
  );
}
