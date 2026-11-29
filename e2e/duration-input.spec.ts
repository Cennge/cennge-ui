import { expect, expectAccessible, openFixture, test } from "./test";
import type { Page } from "@playwright/test";

const field = (page: Page, name: string) => page.getByRole("spinbutton", { name });
/** The − / + buttons of one field. */
const button = (page: Page, fieldName: string, name: string) =>
  field(page, fieldName).locator("xpath=..").getByRole("button", { name });
const selected = (page: Page, name: string) =>
  field(page, name).evaluate((input: HTMLInputElement) => input.value.slice(input.selectionStart ?? 0, input.selectionEnd ?? 0));

test.beforeEach(async ({ page }) => {
  await openFixture(page, "duration-input");
});

test("typed the short way and Tab: shown as clock digits, the value in seconds", async ({ page }) => {
  const plank = field(page, "Plank");
  for (const [typed, shown, seconds] of [
    ["1h", "60:00", "600"], // over the max: refused below
    ["2m 15s", "2:15", "135"],
    ["90", "1:30", "90"],
    ["4:05", "4:05", "245"],
    ["45s", "0:45", "45"],
  ] as const) {
    await plank.fill(typed);
    await page.keyboard.press("Tab");
    if (typed === "1h") {
      await expect(plank).toHaveValue("1h");
      await expect(plank).toHaveAccessibleDescription("Choose a duration of at most 10:00");
      continue;
    }
    await expect(plank).toHaveValue(shown);
    await expect(page.getByTestId("plank-value")).toHaveText(seconds);
  }
});

test("text that is not a duration stays, with the reason; Escape restores the value", async ({ page }) => {
  const plank = field(page, "Plank");
  await plank.fill("a minute or so");
  await page.keyboard.press("Tab");
  await expect(plank).toHaveAttribute("aria-invalid", "true");
  await expect(plank).toHaveAccessibleDescription("Enter a duration as MM:SS");
  await expect(page.getByTestId("plank-value")).toHaveText("90");
  await plank.press("Escape");
  await expect(plank).toHaveValue("1:30");
  await expect(plank).not.toHaveAttribute("aria-invalid");
});

test("arrows change the part under the caret, carry, and keep the part selected", async ({ page }) => {
  const rest = field(page, "Rest between sets");
  await rest.focus(); // all selected: the seconds move by the step
  await page.keyboard.press("ArrowUp");
  await expect(rest).toHaveValue("2:15");
  expect(await selected(page, "Rest between sets")).toBe("15");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(rest).toHaveValue("3:00"); // carried into the minutes
  await page.keyboard.press("Home"); // caret in the minutes
  await page.keyboard.press("ArrowUp");
  await expect(rest).toHaveValue("4:00");
  expect(await selected(page, "Rest between sets")).toBe("4");
  await page.keyboard.press("PageUp");
  await expect(rest).toHaveValue("5:00"); // stops at max
  await page.keyboard.press("PageDown");
  await expect(rest).toHaveValue("0:15"); // and at min
});

test("hours pass 23 and the minutes carry into them", async ({ page }) => {
  const fast = field(page, "Голодание");
  await fast.focus();
  await page.keyboard.press("End"); // caret in the minutes
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(fast).toHaveValue("17:00");
  await fast.fill("30 ч");
  await page.keyboard.press("Tab");
  await expect(fast).toHaveValue("30:00");
  await expect(fast).toHaveAttribute("aria-valuetext", "30 часов");
});

test("screen readers get a spinbutton with the spoken duration and named buttons", async ({ page }) => {
  const plank = field(page, "Plank");
  await expect(plank).toHaveAttribute("aria-valuenow", "90");
  await expect(plank).toHaveAttribute("aria-valuetext", "1 minute, 30 seconds");
  await expect(plank).toHaveAttribute("aria-valuemax", "600");
  await expect(field(page, "Sleep")).toHaveAttribute("aria-valuetext", "7 hours, 30 minutes");
  await expect(page.getByRole("button", { name: "Add 15 seconds" }).first()).toBeAttached();
  await expect(page.getByRole("button", { name: "Убрать 30 минут" })).toBeAttached();
});

test("buttons step by the step without stealing focus, and disable at the bound", async ({ page, isMobile }) => {
  const plank = field(page, "Plank");
  await plank.focus();
  const add = button(page, "Plank", "Add 15 seconds");
  if (isMobile) await add.tap();
  else await add.click();
  await expect(plank).toHaveValue("1:45");
  await expect(page.getByTestId("plank-value")).toHaveText("105");
  await expect(plank).toBeFocused();

  const rest = field(page, "Rest between sets");
  await rest.fill("4:50");
  await page.keyboard.press("Enter");
  const addRest = button(page, "Rest between sets", "Add 15 seconds");
  if (isMobile) await addRest.tap();
  else await addRest.click();
  await expect(rest).toHaveValue("5:00"); // snapped to the step and capped
  await expect(addRest).toBeDisabled();
});

test("press and hold repeats, release stops", async ({ page, isMobile }) => {
  test.skip(isMobile, "Playwright cannot hold a touch point; covered on desktop");
  const box = await button(page, "Plank", "Add 15 seconds").boundingBox();
  if (!box) throw new Error("no button");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(900);
  await page.mouse.up();
  const afterRelease = Number(await page.getByTestId("plank-value").textContent());
  expect(afterRelease).toBeGreaterThanOrEqual(90 + 15 * 3);
  await page.waitForTimeout(300);
  expect(Number(await page.getByTestId("plank-value").textContent())).toBe(afterRelease);
});

test("held, the buttons speed up and then move by whole minutes", async ({ page, isMobile }) => {
  test.skip(isMobile, "Playwright cannot hold a touch point; covered on desktop");
  const run = field(page, "Run");
  const box = await button(page, "Run", "Add 1 second").boundingBox();
  if (!box) throw new Error("no button");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  // 5 minutes on from 32:05 in a few seconds: at a flat beat of one second each it would take 24.
  await expect
    .poll(async () => Number(await run.getAttribute("aria-valuenow")), { timeout: 10_000 })
    .toBeGreaterThanOrEqual(1925 + 300);
  await page.mouse.up();
});

test("the sides layout puts a 44px button at each end of the field", async ({ page }) => {
  const rest = await field(page, "Rest between sets").boundingBox();
  const minus = await button(page, "Rest between sets", "Subtract 15 seconds").boundingBox();
  const plus = await button(page, "Rest between sets", "Add 15 seconds").boundingBox();
  if (!rest || !minus || !plus) throw new Error("no layout");
  expect(minus.width).toBeGreaterThanOrEqual(44);
  expect(minus.height).toBeGreaterThanOrEqual(44);
  expect(plus.width).toBeGreaterThanOrEqual(44);
  expect(minus.x + minus.width).toBeLessThanOrEqual(rest.x);
  expect(plus.x).toBeGreaterThanOrEqual(rest.x + rest.width);
});

test("Enter on text that is not a duration does not submit; the reason is said", async ({ page }) => {
  const sleep = field(page, "Sleep");
  await sleep.fill("about seven hours");
  await page.keyboard.press("Enter");
  await expect(sleep).toHaveAttribute("aria-invalid", "true");
  await expect(sleep).toHaveAccessibleDescription("Enter a duration as H:MM");
  await expect(sleep).toBeFocused();
  await expect(sleep.locator("xpath=../..").locator('[aria-live="polite"]')).toHaveText("Enter a duration as H:MM");
  // A click on Save is blocked the same way.
  await page.getByRole("button", { name: "Save" }).click();
  await expect(sleep).toBeFocused();
  await expect(page.getByTestId("submitted")).toHaveText("");
  await sleep.press("Escape");
  await expect(sleep).not.toHaveAttribute("aria-invalid");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("submitted")).toHaveText('{"sleep":"27000","run":"1925"}');
});

test("the form gets seconds, already on Enter; a required empty field says so", async ({ page }) => {
  const sleep = field(page, "Sleep");
  await sleep.fill("6h 45");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("submitted")).toHaveText('{"sleep":"24300","run":"1925"}');
  await expect(sleep).toHaveValue("6:45");

  const run = field(page, "Run");
  await run.fill("");
  await run.press("Enter");
  await expect(run).toHaveAttribute("aria-invalid", "true");
  await expect(run).toBeFocused();
});

test("a disabled field cannot be edited or stepped", async ({ page }) => {
  await expect(field(page, "Warm-up")).toBeDisabled();
  await expect(button(page, "Warm-up", "Add 1 second")).toBeDisabled();
});

for (const theme of ["dark", "light"] as const) {
  test(`passes axe in the ${theme} theme`, async ({ page }) => {
    await openFixture(page, "duration-input", theme);
    await field(page, "Plank").fill("soon");
    await page.keyboard.press("Tab");
    await expectAccessible(page);
  });
}
