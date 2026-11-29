/*
 * Amounts of time in seconds, written as clock digits ("1:30", "1:05:00") and read back from
 * clock digits or from numbers with units ("1h 30m", "45 min", "1.5h", "90s").
 */

export type DurationInputFormat = "h:mm" | "h:mm:ss" | "mm:ss";

export type DurationUnit = "hours" | "minutes" | "seconds";

export const unitSeconds: Record<DurationUnit, number> = { hours: 3600, minutes: 60, seconds: 1 };

const smaller: Record<DurationUnit, DurationUnit | null> = { hours: "minutes", minutes: "seconds", seconds: null };

/** The parts a format shows, largest first. */
export function formatUnits(format: DurationInputFormat): DurationUnit[] {
  if (format === "h:mm") return ["hours", "minutes"];
  if (format === "mm:ss") return ["minutes", "seconds"];
  return ["hours", "minutes", "seconds"];
}

/** Seconds in the smallest part a format shows: what typed values are rounded to. */
export function smallestUnit(format: DurationInputFormat): number {
  return format === "h:mm" ? 60 : 1;
}

/** Whole hours, minutes and seconds of the parts a format shows; the largest part takes the rest. */
export function splitDuration(seconds: number, format: DurationInputFormat): Partial<Record<DurationUnit, number>> {
  const units = formatUnits(format);
  const unit = smallestUnit(format);
  let rest = Math.round(Math.max(0, seconds) / unit) * unit;
  const parts: Partial<Record<DurationUnit, number>> = {};
  for (const name of units) {
    const size = unitSeconds[name];
    parts[name] = Math.floor(rest / size);
    rest -= parts[name]! * size;
  }
  return parts;
}

const pad = (value: number) => String(value).padStart(2, "0");

/**
 * 5400 → "1:30" in h:mm, "90:00" in mm:ss, "1:30:00" in h:mm:ss. The leading part is not padded, as on
 * Timer and phone clocks ("0:45", "7:30"), and hours may pass 23.
 */
export function formatDuration(seconds: number, format: DurationInputFormat): string {
  const parts = splitDuration(seconds, format);
  return formatUnits(format)
    .map((name, index) => (index === 0 ? String(parts[name] ?? 0) : pad(parts[name] ?? 0)))
    .join(":");
}

/** Where each part sits in the text from formatDuration, for arrow keys that change the part at the caret. */
export function durationSegments(text: string, format: DurationInputFormat) {
  const segments: { unit: DurationUnit; start: number; end: number }[] = [];
  let offset = 0;
  const pieces = text.split(":");
  formatUnits(format).forEach((unit, index) => {
    const length = pieces[index]?.length ?? 0;
    segments.push({ unit, start: offset, end: offset + length });
    offset += length + 1;
  });
  return segments;
}

/** "H:MM", "MM:SS", "H:MM:SS": the placeholder and the pattern named in the error. */
export const durationPattern = (format: DurationInputFormat) => format.toUpperCase();

const englishWords: Record<string, DurationUnit> = {
  h: "hours", hr: "hours", hrs: "hours", hour: "hours", hours: "hours",
  m: "minutes", min: "minutes", mins: "minutes", minute: "minutes", minutes: "minutes",
  s: "seconds", sec: "seconds", secs: "seconds", second: "seconds", seconds: "seconds",
};

const wordCache = new Map<string, Map<string, DurationUnit>>();

const normalise = (word: string, locale: string) => word.toLocaleLowerCase(locale).replace(/\.$/, "").trim();

/** Unit words of the locale ("ч", "Std.", "минут") in every length and plural form, plus English ones. */
function unitWords(locale: string): Map<string, DurationUnit> {
  let words = wordCache.get(locale);
  if (words) return words;
  words = new Map(Object.entries(englishWords));
  const intlUnit = { hours: "hour", minutes: "minute", seconds: "second" } as const;
  for (const unit of ["hours", "minutes", "seconds"] as const) {
    for (const unitDisplay of ["narrow", "short", "long"] as const) {
      try {
        const formatter = new Intl.NumberFormat(locale, { style: "unit", unit: intlUnit[unit], unitDisplay });
        for (const count of [1, 2, 5, 1.5]) {
          for (const part of formatter.formatToParts(count)) {
            if (part.type !== "unit") continue;
            const word = normalise(part.value, locale);
            if (word && !/\d/.test(word) && !words.has(word)) words.set(word, unit);
          }
        }
      } catch {
        // A runtime without unit formatting still reads the English words.
      }
    }
  }
  wordCache.set(locale, words);
  return words;
}

/**
 * Reads typed text as seconds, or `null` when it is not a duration. Empty text is not read here.
 *
 * - Clock digits, the last group in the smallest part the format shows: "1:30" is 1 h 30 min in h:mm and
 *   1 min 30 s in mm:ss; three groups are always h:mm:ss. "." and "," separate groups too.
 * - A bare number is in the smallest part: "90" is 90 minutes in h:mm, 90 seconds in mm:ss.
 * - Numbers with units, in the locale's words or English ones: "1h 30m", "1h30", "45 min", "1.5h", "90s".
 *   A number after a unit without one of its own is in the next smaller unit ("1h30").
 */
export function parseDuration(text: string, format: DurationInputFormat, locale: string): number | null {
  const input = text.trim().toLocaleLowerCase(locale);
  if (!input) return null;

  if (/^\d+$/.test(input)) return Number(input) * smallestUnit(format);

  const clock = /^\d+(?:[:.,]\d{2}){1,2}$/.test(input) ? input.split(/[:.,]/).map(Number) : null;
  if (clock) {
    if (clock.slice(1).some((group) => group > 59)) return null;
    const units: DurationUnit[] =
      clock.length === 3 ? ["hours", "minutes", "seconds"] : formatUnits(format).slice(-2);
    return clock.reduce((total, group, index) => total + group * unitSeconds[units[index]!], 0);
  }

  // Numbers with units.
  const words = unitWords(locale);
  const used = new Set<DurationUnit>();
  let rest = input;
  let previous: DurationUnit | null = null;
  let total = 0;
  while (rest) {
    rest = rest.replace(/^[\s,;+]+/, "");
    if (!rest) break;
    const number = /^(\d+(?:[.,]\d+)?|[.,]\d+)\s*/.exec(rest);
    if (!number) return null;
    rest = rest.slice(number[0].length);
    const word = /^(\p{L}+)\.?/u.exec(rest);
    let unit: DurationUnit | null;
    if (word) {
      unit = words.get(normalise(word[1]!, locale)) ?? null;
      if (!unit) return null; // a word that is no unit
      rest = rest.slice(word[0].length);
    } else {
      unit = previous ? smaller[previous] : null;
    }
    if (!unit || used.has(unit)) return null;
    used.add(unit);
    previous = unit;
    total += Number(number[1]!.replace(",", ".")) * unitSeconds[unit];
  }
  return used.size ? total : null;
}

/* -------------------------------------------------------------- spoken */

interface DurationFormatLike {
  format(duration: Partial<Record<DurationUnit, number>>): string;
}
type DurationFormatConstructor = new (locale: string, options: Record<string, string>) => DurationFormatLike;

/** Intl.DurationFormat where the runtime has it (Chrome 129, Safari 16.4, Firefox 136, Node 23). */
export const intlDurationFormat = (): DurationFormatConstructor | undefined =>
  (Intl as unknown as { DurationFormat?: DurationFormatConstructor }).DurationFormat;

/** "1 hour", "30 minutes" in the locale, for runtimes without Intl.DurationFormat. */
export function unitPhrase(count: number, unit: DurationUnit, locale: string): string {
  const intlUnit = { hours: "hour", minutes: "minute", seconds: "second" }[unit];
  try {
    return new Intl.NumberFormat(locale, { style: "unit", unit: intlUnit, unitDisplay: "long" }).format(count);
  } catch {
    return `${count} ${count === 1 ? intlUnit : unit}`;
  }
}

/** Joins "1 hour" and "30 minutes" the locale's way: "1 hour, 30 minutes". */
export function joinPhrases(phrases: string[], locale: string): string {
  const ListFormat = (Intl as unknown as { ListFormat?: new (l: string, o: object) => { format(list: string[]): string } })
    .ListFormat;
  return ListFormat ? new ListFormat(locale, { type: "unit", style: "long" }).format(phrases) : phrases.join(", ");
}
