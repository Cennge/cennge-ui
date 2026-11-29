/** Hours, minutes, whole seconds and tenths of an amount of seconds. Negative or broken amounts are 0. */
export function timeParts(seconds: number) {
  const tenthsTotal = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds * 10 + 1e-6) : 0;
  const whole = Math.floor(tenthsTotal / 10);
  return {
    hours: Math.floor(whole / 3600),
    minutes: Math.floor((whole % 3600) / 60),
    seconds: whole % 60,
    tenths: tenthsTotal % 10,
  };
}

const numberFormats = new Map<string, Intl.NumberFormat>();
function numberFormat(locale: string, digits: number) {
  const key = `${locale}|${digits}`;
  let format = numberFormats.get(key);
  if (!format) {
    format = new Intl.NumberFormat(locale, {
      minimumIntegerDigits: digits,
      useGrouping: false,
    });
    numberFormats.set(key, format);
  }
  return format;
}

function decimalSign(locale: string) {
  return new Intl.NumberFormat(locale).formatToParts(1.5).find((part) => part.type === "decimal")?.value ?? ".";
}

export interface FormatTimerTimeOptions {
  /** @default "en-US" */
  locale?: string;
  /** Adds tenths of a second after the seconds: "1:05.3". */
  tenths?: boolean;
}

/**
 * Seconds as a clock reads them: "1:05" under an hour, "1:02:05" past one, with "1:05.3" for tenths.
 * Digits and the decimal sign follow the locale; amounts are cut, not rounded, as a stopwatch shows them.
 */
export function formatTimerTime(seconds: number, { locale = "en-US", tenths = false }: FormatTimerTimeOptions = {}): string {
  const parts = timeParts(seconds);
  const one = numberFormat(locale, 1);
  const two = numberFormat(locale, 2);
  const clock =
    parts.hours > 0
      ? `${one.format(parts.hours)}:${two.format(parts.minutes)}:${two.format(parts.seconds)}`
      : `${one.format(parts.minutes)}:${two.format(parts.seconds)}`;
  return tenths ? `${clock}${decimalSign(locale)}${one.format(parts.tenths)}` : clock;
}

type DurationFormatConstructor = new (
  locale: string,
  options: { style: "long" },
) => {
  format: (duration: { hours?: number; minutes?: number; seconds?: number }) => string;
};

/**
 * Whole seconds in words, "1 hour, 2 minutes, 5 seconds", for screen readers: "1:02:05" is read as a
 * time of day. Intl.DurationFormat where the browser has it, else Intl's units joined as a list.
 */
export function speakDuration(seconds: number, locale = "en-US"): string {
  const { hours, minutes, seconds: rest } = timeParts(Math.floor(Math.max(0, seconds)));
  const DurationFormat = (Intl as unknown as { DurationFormat?: DurationFormatConstructor }).DurationFormat;
  const all: [string, number][] = [
    ["hour", hours],
    ["minute", minutes],
    ["second", rest],
  ];
  const units = all.filter(([, amount]) => amount > 0);
  // Nothing left still says so: "0 seconds".
  if (units.length === 0) units.push(["second", 0]);
  if (DurationFormat) {
    try {
      const duration: Record<string, number> = {};
      for (const [unit, amount] of units) duration[`${unit}s`] = amount;
      // DurationFormat leaves zero parts out, so "0 seconds" is written by the fallback below.
      if (hours + minutes + rest > 0) return new DurationFormat(locale, { style: "long" }).format(duration);
    } catch {
      // An engine that has it but refuses the locale writes it the other way.
    }
  }
  const words = units.map(([unit, amount]) =>
    new Intl.NumberFormat(locale, {
      style: "unit",
      unit,
      unitDisplay: "long",
    }).format(amount),
  );
  return new Intl.ListFormat(locale, { type: "unit", style: "long" }).format(words);
}
