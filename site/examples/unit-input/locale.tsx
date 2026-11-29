"use client";

import { UnitInput } from "cennge-ui";

export default function Russian() {
  return (
    <div className="w-full max-w-sm">
      <UnitInput
        label="Вес"
        locale="ru-RU"
        units={[
          { value: "kg", label: "кг", factor: 1, step: 0.1 },
          { value: "lb", label: "фнт", factor: 0.45359237, step: 0.1 },
        ]}
        defaultValue={80.5}
        min={0}
        labels={{ unit: "Единица", increment: "Больше", decrement: "Меньше" }}
      />
    </div>
  );
}
