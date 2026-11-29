import type { Locator, Page } from "@playwright/test";
import { expect, expectAccessible, openFixture, test } from "./test";

/** One timer of the fixture, found by the name screen readers hear. */
const timerNamed = (page: Page, name: string) =>
  page.locator('[data-slot="timer"]').filter({ has: page.getByRole("timer", { name, exact: true }) });
const digits = (timer: Locator) => timer.locator('[data-slot="timer-digits"] > span').last();
/** m:ss as seconds. */
const seconds = async (timer: Locator) => {
  const [m, s] = (await digits(timer).innerText()).split(":").map(Number);
  return m! * 60 + s!;
};
const press = async (button: Locator, isMobile: boolean) => (isMobile ? button.tap() : button.click());

// Each test has a fresh browser context, so the rest timer's saved state starts empty.
test.beforeEach(async ({ page }) => {
  await openFixture(page, "timer");
});

test("screen readers get named timers that stay quiet, their time in words, and named buttons", async ({ page }) => {
  const rest = page.getByRole("timer", { name: "Rest" });
  await expect(rest).toHaveAttribute("aria-live", "off");
  // The digits are for the eye; what is read is the time in words.
  await expect(rest).toMatchAriaSnapshot(`- timer "Rest": 1 minute, 30 seconds left`);
  await expect(page.getByRole("timer", { name: "Plank" })).toMatchAriaSnapshot(`- timer "Plank": 0 seconds`);
  const controls = timerNamed(page, "Rest").getByRole("group", { name: "Rest controls" });
  for (const name of ["Subtract 15 seconds", "Start", "Add 15 seconds", "Reset"]) {
    await expect(controls.getByRole("button", { name, exact: true })).toBeVisible();
  }
  // The plank is a stopwatch: nothing to add or take off.
  await expect(timerNamed(page, "Plank").getByRole("button", { name: /seconds/ })).toHaveCount(0);
});

test("the keyboard runs it: start, pause and resume from one button that keeps focus", async ({ page }) => {
  const rest = timerNamed(page, "Rest");
  await rest.getByRole("button", { name: "Subtract 15 seconds" }).focus();
  await page.keyboard.press("Tab");
  const main = rest.getByRole("button", { name: "Start" });
  await expect(main).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("rest-status")).toHaveText("running");
  await expect.poll(() => seconds(rest)).toBeLessThan(90);
  const pause = rest.getByRole("button", { name: "Pause" });
  await expect(pause).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.getByTestId("rest-status")).toHaveText("paused");
  const held = await seconds(rest);
  await expect(page.getByRole("timer", { name: "Rest" })).toMatchAriaSnapshot(`- timer "Rest": /, paused$/`);
  await page.waitForTimeout(1200);
  expect(await seconds(rest)).toBe(held);
  await expect(rest.getByRole("button", { name: "Resume" })).toBeFocused();
});

test("± changes the time left by 15 seconds, by mouse or by touch", async ({ page, isMobile }) => {
  const rest = timerNamed(page, "Rest");
  await press(rest.getByRole("button", { name: "Add 15 seconds" }), isMobile);
  await expect(digits(rest)).toHaveText("1:45");
  await press(rest.getByRole("button", { name: "Subtract 15 seconds" }), isMobile);
  await press(rest.getByRole("button", { name: "Subtract 15 seconds" }), isMobile);
  await expect(digits(rest)).toHaveText("1:15");
  await press(rest.getByRole("button", { name: "Reset" }), isMobile);
  await expect(digits(rest)).toHaveText("1:30");
});

test("a countdown ends once: onFinish, a polite \"Time's up\", the digits at 0:00, and Restart", async ({ page }) => {
  const set = timerNamed(page, "Squat set");
  await set.getByRole("button", { name: "Start" }).click();
  await expect(page.getByTestId("set-finished")).toHaveText("1", { timeout: 6000 });
  await expect(digits(set)).toHaveText("0:00");
  await expect(set.locator('[aria-live="polite"]')).toHaveText("Squat set: Time's up");
  await expect(page.getByRole("timer", { name: "Squat set" })).toMatchAriaSnapshot(`- timer "Squat set": Time's up`);
  await expect(set.getByRole("button", { name: "Restart" })).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByTestId("set-finished")).toHaveText("1");
});

test("taking off the last seconds ends it, and focus moves from the disabled − to Restart", async ({ page }) => {
  const set = timerNamed(page, "Squat set");
  await set.getByRole("button", { name: "Start" }).click();
  const subtract = set.getByRole("button", { name: "Subtract 15 seconds" });
  await subtract.focus();
  await page.keyboard.press("Enter");
  await expect(subtract).toBeDisabled();
  await expect(set.getByRole("button", { name: "Restart" })).toBeFocused();
  await expect(page.getByTestId("set-finished")).toHaveText("1");
});

test("a countdown that runs out later leaves focus and scroll where the person put them", async ({ page, isMobile }) => {
  const set = timerNamed(page, "Squat set");
  // − then + leaves the 3 seconds as they were, with − having had focus where a press focuses.
  await press(set.getByRole("button", { name: "Add 15 seconds" }), isMobile);
  await press(set.getByRole("button", { name: "Subtract 15 seconds" }), isMobile);
  await press(set.getByRole("button", { name: "Start" }), isMobile);
  // Off to the page around it, then down the page, as when logging the next set.
  if (isMobile) await page.touchscreen.tap(4, 4);
  else await page.mouse.click(4, 4);
  await page.evaluate(() => {
    document.body.style.paddingBottom = "200vh";
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  const scrolled = await page.evaluate(() => window.scrollY);
  expect(scrolled).toBeGreaterThan(0);
  await expect(page.getByTestId("set-finished")).toHaveText("1", { timeout: 6000 });
  await expect(set.getByRole("button", { name: "Restart" })).not.toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
});

test("Reset is disabled until there is something to reset", async ({ page }) => {
  const set = timerNamed(page, "Squat set");
  const reset = set.getByRole("button", { name: "Reset" });
  await expect(reset).toBeDisabled();
  await set.getByRole("button", { name: "Start" }).click();
  await expect(reset).toBeEnabled();
  await reset.focus();
  await page.keyboard.press("Enter");
  await expect(reset).toBeDisabled();
  await expect(set.getByRole("button", { name: "Start" })).toBeFocused();
});

test("in forced colours the ring is drawn in system colours, not the accent", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  test.skip(!(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)), "no forced-colours emulation here");
  const rest = timerNamed(page, "Rest");
  const stroke = (slot: string) => rest.locator(`[data-slot="${slot}"]`).evaluate((el) => getComputedStyle(el).stroke);
  const system = await page.evaluate(() => {
    const probe = document.createElement("span");
    probe.style.color = "CanvasText";
    probe.style.stroke = "GrayText";
    document.body.append(probe);
    const { color, stroke } = getComputedStyle(probe);
    probe.remove();
    return { text: color, gray: stroke };
  });
  expect(await stroke("timer-indicator")).toBe(system.text);
  expect(await stroke("timer-track")).toBe(system.gray);
});

test("time comes from the clock: a jump of a minute, as after a locked phone, shows at once", async ({ page }) => {
  await page.clock.install();
  await openFixture(page, "timer");
  const rest = timerNamed(page, "Rest");
  await rest.getByRole("button", { name: "Start" }).click();
  await page.clock.fastForward("01:00");
  await expect.poll(() => seconds(rest)).toBeLessThanOrEqual(30);
  expect(await seconds(rest)).toBeGreaterThanOrEqual(28);
});

test("a running timer survives a reload through its saved state", async ({ page }) => {
  const rest = timerNamed(page, "Rest");
  await rest.getByRole("button", { name: "Start" }).click();
  await expect.poll(() => seconds(rest)).toBeLessThanOrEqual(88);
  await page.reload();
  await expect(page.getByTestId("fixture-ready")).toBeAttached({ timeout: 30_000 });
  await expect(page.getByTestId("rest-status")).toHaveText("running");
  await expect(rest.getByRole("button", { name: "Pause" })).toBeVisible();
  expect(await seconds(rest)).toBeLessThanOrEqual(88);
});

test("the digits keep their width while counting, and the ring drains on its own clock", async ({ page }) => {
  const plank = timerNamed(page, "Plank");
  const box = plank.locator('[data-slot="timer-digits"]');
  const before = (await box.boundingBox())!.width;
  await plank.getByRole("button", { name: "Start" }).click();
  const widths = new Set<number>();
  for (let i = 0; i < 8; i++) {
    widths.add(Math.round((await box.boundingBox())!.width));
    await page.waitForTimeout(130);
  }
  expect([...widths]).toEqual([Math.round(before)]);

  const rest = timerNamed(page, "Rest");
  await rest.getByRole("button", { name: "Start" }).click();
  await expect.poll(() => rest.locator('[data-slot="timer-indicator"]').evaluate((circle) => circle.getAnimations().length)).toBe(1);
  await rest.getByRole("button", { name: "Pause" }).click();
  await expect.poll(() => rest.locator('[data-slot="timer-indicator"]').evaluate((circle) => circle.getAnimations().length)).toBe(0);
});

test("with reduced motion the ring steps once a second instead of animating", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const rest = timerNamed(page, "Rest");
  await rest.getByRole("button", { name: "Start" }).click();
  const indicator = rest.locator('[data-slot="timer-indicator"]');
  const start = Number(await indicator.getAttribute("stroke-dashoffset"));
  await expect.poll(async () => Number(await indicator.getAttribute("stroke-dashoffset"))).toBeGreaterThan(start);
  expect(await indicator.evaluate((circle) => circle.getAnimations().length)).toBe(0);
});

for (const theme of ["dark", "light"] as const) {
  test(`no axe violations in ${theme}, running and finished`, async ({ page }) => {
    await openFixture(page, "timer", theme);
    await timerNamed(page, "Squat set").getByRole("button", { name: "Start" }).click();
    await timerNamed(page, "Plank").getByRole("button", { name: "Start" }).click();
    await expect(page.getByTestId("set-finished")).toHaveText("1", { timeout: 6000 });
    await timerNamed(page, "Plank").getByRole("button", { name: "Pause" }).click();
    await expectAccessible(page);
  });
}
