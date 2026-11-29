import { useState } from "react";
import { NumberInput } from "cennge-ui";

export default function NumberInputFixture() {
  const [stars, setStars] = useState<number | null>(5);
  const [weight, setWeight] = useState<number | null>(60);
  const [submitted, setSubmitted] = useState("");

  return (
    <>
      <NumberInput label="Stars" value={stars} onValueChange={setStars} min={0} max={100} />
      <p>
        stars: <span data-testid="stars-value">{stars === null ? "null" : String(stars)}</span>
      </p>

      <NumberInput label="Ratio" defaultValue={0.2} step={0.1} min={0} max={1} />

      <NumberInput
        label="Цена"
        locale="ru-RU"
        defaultValue={1500}
        formatOptions={{ style: "currency", currency: "RUB" }}
      />

      <form
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))));
        }}
        className="flex flex-col gap-3"
      >
        <NumberInput label="Budget" name="budget" defaultValue={12000} max={20000} />
        <button type="submit" className="self-start rounded-small bg-surface-4 px-3 py-1.5 text-sm">
          Submit
        </button>
      </form>
      <p>
        submitted: <span data-testid="submitted">{submitted}</span>
      </p>

      <NumberInput label="Disabled" isDisabled defaultValue={3} />

      {/* A logged set: the thumb layout, plates in 2.5 kg. */}
      <div className="grid grid-cols-2 gap-3">
        <NumberInput
          label="Weight"
          stepperPlacement="sides"
          value={weight}
          onValueChange={setWeight}
          min={0}
          max={500}
          step={2.5}
          formatOptions={{ style: "unit", unit: "kilogram" }}
        />
        <NumberInput
          label="Reps"
          stepperPlacement="sides"
          defaultValue={8}
          min={1}
          max={50}
          endContent={<span className="text-sm text-muted">reps</span>}
        />
      </div>
      <p>
        weight: <span data-testid="weight-value">{weight === null ? "null" : String(weight)}</span>
      </p>

      <NumberInput
        label="Water"
        stepperPlacement="sides"
        size="lg"
        radius="full"
        variant="bordered"
        defaultValue={250}
        min={0}
        max={5000}
        step={50}
        formatOptions={{ style: "unit", unit: "milliliter" }}
      />
      <NumberInput label="Sets" stepperPlacement="sides" size="sm" defaultValue={3} min={1} max={10} />

      {/* A long range, for press and hold. */}
      <NumberInput label="Energy" defaultValue={1200} min={0} max={5000} step={10} description="kcal" />
    </>
  );
}
