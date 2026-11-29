import { useState } from "react";
import { Button, DurationInput, Form } from "cennge-ui";

export default function DurationInputFixture() {
  const [plank, setPlank] = useState<number | null>(90);
  const [submitted, setSubmitted] = useState("");

  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2">
        <DurationInput
          label="Plank"
          value={plank}
          onValueChange={setPlank}
          step={15}
          max={600}
          description="Up to 10 minutes"
        />
        <DurationInput
          label="Rest between sets"
          defaultValue={120}
          step={15}
          min={15}
          max={300}
          variant="bordered"
          stepperPlacement="sides"
        />
      </div>
      <p>
        plank: <span data-testid="plank-value">{plank === null ? "null" : String(plank)}</span>
      </p>

      <Form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))));
        }}
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <DurationInput label="Sleep" name="sleep" format="h:mm" defaultValue={7.5 * 3600} step={900} hideStepper />
          <DurationInput label="Run" name="run" format="h:mm:ss" defaultValue={1925} isRequired />
        </div>
        <Button type="submit" className="self-start">
          Save
        </Button>
      </Form>
      <p>
        submitted: <span data-testid="submitted">{submitted}</span>
      </p>

      <div className="grid gap-5 sm:grid-cols-2">
        <DurationInput
          label="Голодание"
          locale="ru-RU"
          format="h:mm"
          defaultValue={16 * 3600}
          step={1800}
          size="lg"
          labels={{ increment: (amount) => `Добавить ${amount}`, decrement: (amount) => `Убрать ${amount}` }}
          formatError={(error) => (error.type === "invalid" ? `Введите время как ${error.pattern}` : "Вне диапазона")}
        />
        <DurationInput label="Warm-up" defaultValue={300} isDisabled size="sm" />
      </div>
      {/* Somewhere for Tab to go: headless Firefox has no browser UI after the last field. */}
      <Button className="self-start">Done</Button>
    </>
  );
}
