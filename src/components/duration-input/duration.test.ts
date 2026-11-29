import { durationSegments, formatDuration, parseDuration } from "./duration";

describe("formatDuration", () => {
  it("writes the parts of the format; the leading part is not padded and hours pass 23", () => {
    expect(formatDuration(5400, "h:mm")).toBe("1:30");
    expect(formatDuration(5400, "mm:ss")).toBe("90:00");
    expect(formatDuration(5400, "h:mm:ss")).toBe("1:30:00");
    expect(formatDuration(45, "mm:ss")).toBe("0:45");
    expect(formatDuration(1925, "h:mm:ss")).toBe("0:32:05");
    expect(formatDuration(30 * 3600, "h:mm")).toBe("30:00");
  });

  it("rounds to the smallest part shown", () => {
    expect(formatDuration(89.6, "mm:ss")).toBe("1:30");
    expect(formatDuration(5430, "h:mm")).toBe("1:31");
  });
});

describe("parseDuration", () => {
  const read = (text: string, format: "h:mm" | "h:mm:ss" | "mm:ss" = "mm:ss", locale = "en-US") =>
    parseDuration(text, format, locale);

  it("reads clock digits from the smallest part up", () => {
    expect(read("1:30")).toBe(90);
    expect(read("1:30", "h:mm")).toBe(5400);
    expect(read("1:30", "h:mm:ss")).toBe(90);
    expect(read("2:05:00", "h:mm")).toBe(7500);
    expect(read("2:05:00")).toBe(7500);
    expect(read("1.30", "h:mm")).toBe(5400);
  });

  it("a bare number is in the smallest part", () => {
    expect(read("90")).toBe(90);
    expect(read("90", "h:mm")).toBe(5400);
  });

  it("reads numbers with units", () => {
    expect(read("1h 30m")).toBe(5400);
    expect(read("1h30")).toBe(5400);
    expect(read("1h30m15")).toBe(5415);
    expect(read("45 min")).toBe(2700);
    expect(read("1.5h")).toBe(5400);
    expect(read("90s")).toBe(90);
    expect(read("2 hours, 15 minutes")).toBe(8100);
    expect(read("1 Hr 5 Mins")).toBe(3900);
  });

  it("reads the locale's unit words and decimal comma", () => {
    expect(read("1 ч 30 мин", "h:mm", "ru-RU")).toBe(5400);
    expect(read("1,5 ч", "h:mm", "ru-RU")).toBe(5400);
    expect(read("2 Std. 10 Min.", "h:mm", "de-DE")).toBe(7800);
    expect(read("1 мин 30 с", "mm:ss", "ru-RU")).toBe(90);
  });

  it("refuses what is not a duration", () => {
    for (const text of ["abc", "1:75", "1:5", "1.5", "1h 2h", "5 apples", "-5", "1:30h", "h"]) {
      expect(read(text), text).toBeNull();
    }
  });
});

describe("durationSegments", () => {
  it("finds each part in the text", () => {
    expect(durationSegments("10:05:30", "h:mm:ss")).toEqual([
      { unit: "hours", start: 0, end: 2 },
      { unit: "minutes", start: 3, end: 5 },
      { unit: "seconds", start: 6, end: 8 },
    ]);
  });
});
