"use client";

import { DurationInput } from "cennge-ui";

export default function Translated() {
  return (
    <DurationInput
      className="max-w-64"
      label="Планка"
      locale="ru-RU"
      defaultValue={60}
      step={15}
      max={300}
      labels={{ increment: (amount) => `Добавить ${amount}`, decrement: (amount) => `Убрать ${amount}` }}
      formatError={(error) =>
        error.type === "invalid" ? `Введите время как ${error.pattern} или 1 мин 30 с` : `Не больше ${error.max}`
      }
    />
  );
}
