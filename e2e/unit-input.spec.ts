import { expect, expectAccessible, openFixture, test } from "./test";
import type { Locator, Page } from "@playwright/test";

const field = (page: Page, name: string) => page.getByRole("spinbutton", { name, exact: true });
/** Where the unit control of one field sits: a radio group or a menu, named "<field> Unit". */
const unitOf = (page: Page, name: string) => field(page, name).locator("xpath=..");

/** A tap on phones, a click elsewhere. */
const press = (target: Locator, isMobile: boolean) => (isMobile ? target.tap() : target.click());

test.beforeEach(async ({ page }) => {
  await openFixture(page, "unit-input");
});

test("screen readers hear the value with its unit, and a unit control named after its field", async ({ page }) => {
  await expect(field(page, "Body weight")).toHaveAttribute("aria-valuetext", "80 kilograms");
  await expect(field(page, "Water")).toHaveAttribute("aria-valuetext", "250 milliliters");
  // No Intl name for a portion: the label says it.
  await expect(field(page, "Rice")).toHaveAttribute("aria-valuetext", "150 grams");
  const group = page.getByRole("radiogroup", { name: "Body weight Unit", exact: true });
  await expect(group.getByRole("radio", { name: "kg" })).toHaveAttribute("aria-checked", "true");
  await expect(group.getByRole("radio", { name: "lb" })).toHaveAttribute("aria-checked", "false");
  // One unit is a suffix that is not read twice.
  await expect(unitOf(page, "Water").getByText("ml")).toHaveAttribute("aria-hidden", "true");
  await expect(page.getByRole("combobox", { name: "Run Unit", exact: true })).toHaveValue("km");
  await expect(page.getByRole("radiogroup", { name: "Rice Unit", exact: true })).toBeVisible();
});

test("an empty field still says its unit", async ({ page }) => {
  const water = field(page, "Water");
  await water.fill("");
  await water.blur();
  await expect(water).not.toHaveAttribute("aria-valuetext");
  await expect(water).toHaveAccessibleDescription("milliliters");
  await water.fill("300");
  await expect(water).toHaveAccessibleDescription("");
});

test("switching the unit converts, and switching back restores the number", async ({ page, isMobile }) => {
  const weight = field(page, "Body weight");
  await press(unitOf(page, "Body weight").getByRole("radio", { name: "lb" }), isMobile);
  await expect(page.getByTestId("weight-value")).toHaveText("176.4 lb");
  await expect(weight).toHaveValue("176.4");
  await expect(weight).toHaveAttribute("aria-valuetext", "176.4 pounds");
  await press(unitOf(page, "Body weight").getByRole("radio", { name: "kg" }), isMobile);
  await expect(page.getByTestId("weight-value")).toHaveText("80 kg");
  await expect(weight).toHaveValue("80");
});

test("a switch that rewrites the number says the new one politely", async ({ page, isMobile }) => {
  const unit = unitOf(page, "Body weight");
  const region = unit.locator('[aria-live="polite"]');
  await expect(region).toHaveText("");
  await press(unit.getByRole("radio", { name: "lb" }), isMobile);
  await expect(region).toHaveText("176.4 pounds");
  const id = await field(page, "Body weight").getAttribute("id");
  await expect(unit.getByRole("radio", { name: "lb" })).toHaveAttribute("aria-controls", id!);
});

test("a typed number is what the next switch converts", async ({ page, isMobile }) => {
  const weight = field(page, "Body weight");
  await press(unitOf(page, "Body weight").getByRole("radio", { name: "lb" }), isMobile);
  // A tap's click can land after the tap resolves: type only once the switch is done.
  await expect(weight).toHaveValue("176.4");
  await weight.fill("200");
  await press(unitOf(page, "Body weight").getByRole("radio", { name: "kg" }), isMobile);
  await expect(weight).toHaveValue("90.7");
  await expect(page.getByTestId("weight-value")).toHaveText("90.7 kg");
});

test("keyboard: Tab reaches the switch once, arrows choose a unit", async ({ page }) => {
  const rice = field(page, "Rice");
  await rice.focus();
  await page.keyboard.press("Tab");
  const unit = unitOf(page, "Rice");
  await expect(unit.getByRole("radio", { name: "g", exact: true })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(unit.getByRole("radio", { name: "oz" })).toBeFocused();
  await expect(unit.getByRole("radio", { name: "oz" })).toHaveAttribute("aria-checked", "true");
  await expect(rice).toHaveValue("5.3");
  await page.keyboard.press("End");
  // Portions have no factor: the number stays.
  await expect(unit.getByRole("radio", { name: "portions" })).toHaveAttribute("aria-checked", "true");
  await expect(rice).toHaveValue("5.3");
  await page.keyboard.press("ArrowRight");
  await expect(unit.getByRole("radio", { name: "g", exact: true })).toBeFocused();
  // Back from portions to grams: the 150 g that was entered.
  await expect(rice).toHaveValue("150");
  // One stop: the next Tab leaves the switch.
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).not.toHaveAttribute("role", "radio");
});

test("more units come as a menu that converts too", async ({ page }) => {
  const run = field(page, "Run");
  const menu = page.getByRole("combobox", { name: "Run Unit" });
  await menu.selectOption("mi");
  await expect(run).toHaveValue("3.1");
  await expect(run).toHaveAttribute("aria-valuetext", "3.1 miles");
  await menu.selectOption("m");
  await expect(run).toHaveValue("5,000");
  await expect(run).toHaveAttribute("aria-valuetext", "5,000 meters");
});

test("the menu is as wide as the chosen unit, not the longest", async ({ page }) => {
  const menu = page.getByRole("combobox", { name: "Run Unit" });
  const face = menu.locator("xpath=..");
  const km = (await face.boundingBox())!.width;
  await menu.selectOption("m");
  await expect.poll(async () => (await face.boundingBox())!.width).toBeLessThan(km - 4);
  // The invisible select covers the face exactly, so any tap on it opens the menu.
  const select = (await menu.boundingBox())!;
  const box = (await face.boundingBox())!;
  expect(Math.abs(select.width - box.width)).toBeLessThan(1);
  expect(Math.abs(select.height - box.height)).toBeLessThan(1);
});

test("clicking the menu leaves focus on it, not on the number", async ({ page, browserName, isMobile }) => {
  test.skip(isMobile || browserName === "webkit", "a click on a select opens the system picker there");
  const menu = page.getByRole("combobox", { name: "Run Unit" });
  await menu.click();
  await expect(menu).toBeFocused();
  await page.keyboard.press("Escape");
});

test("in the thumb layout, the unit is a menu and the steps follow the unit", async ({ page, isMobile }) => {
  const weight = field(page, "Set weight");
  const unit = unitOf(page, "Set weight");
  const menu = page.getByRole("combobox", { name: "Set weight Unit" });
  await expect(menu).toBeVisible();
  const plus = unit.getByRole("button", { name: "Increase" });
  await press(plus, isMobile);
  await expect(weight).toHaveValue("62.5");
  // 137.8 lb lands on the 5 lb step: a weight that can be loaded.
  await menu.selectOption("lb");
  await expect(weight).toHaveValue("140");
  await press(plus, isMobile);
  await expect(weight).toHaveValue("145");
  await expect(weight).toHaveAttribute("aria-valuetext", "145 pounds");
});

for (const width of [360, 390, 412]) {
  test(`the value and its unit fit between the big buttons, half of a ${width}px phone`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    // Every size, with a menu and with a single unit.
    for (const name of ["Set weight", "Squat", "Deadlift", "Curl", "Lunge"]) {
      const weight = field(page, name);
      await weight.fill("142.5");
      await weight.blur();
      const unit = unitOf(page, name);
      const box = (await weight.boundingBox())!;
      const plus = (await unit.getByRole("button", { name: "Increase" }).boundingBox())!;
      const minus = (await unit.getByRole("button", { name: "Decrease" }).boundingBox())!;
      // The text is not cut: the input is as wide as what it holds.
      expect(await weight.evaluate((node: HTMLInputElement) => node.scrollWidth <= node.clientWidth + 1), name).toBe(true);
      expect(box.x, name).toBeGreaterThanOrEqual(minus.x + minus.width - 1);
      expect(box.x + box.width, name).toBeLessThanOrEqual(plus.x + 1);
      // The buttons give up width before the value does, never below 32px.
      expect(plus.width, name).toBeGreaterThanOrEqual(32);
      const menu = unit.getByRole("combobox");
      if ((await menu.count()) === 0) continue;
      const chip = (await menu.boundingBox())!;
      expect(chip.x, name).toBeGreaterThanOrEqual(box.x + box.width - 1);
      expect(chip.x + chip.width, name).toBeLessThanOrEqual(plus.x + 1);
      expect(chip.width, name).toBeGreaterThanOrEqual(24);
      expect(chip.height, name).toBeGreaterThanOrEqual(24);
    }
  });
}

test("a form gets the number under name and the unit under unitName", async ({ page, isMobile }) => {
  await press(unitOf(page, "Coffee").getByRole("radio", { name: "fl oz" }), isMobile);
  // 8.1 fl oz, on the 0.5 fl oz step.
  await expect(field(page, "Coffee")).toHaveValue("8");
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page.getByTestId("submitted")).toHaveText(JSON.stringify({ coffeeUnit: "fl oz", coffee: "8" }));
});

test("unit options are big enough to hit", async ({ page }) => {
  for (const radio of await page.getByRole("radio").all()) {
    const box = (await radio.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(24);
    expect(box.height).toBeGreaterThanOrEqual(24);
  }
});

test("a disabled or read-only field cannot switch its unit, and does not look as if it could", async ({ page }) => {
  for (const name of ["Disabled", "Yesterday"]) {
    const unit = unitOf(page, name);
    for (const radio of await unit.getByRole("radio").all()) await expect(radio).toBeDisabled();
    // Faded like the stepper; the chosen one stays readable but is no longer raised.
    await expect(unit.getByRole("radio", { name: "lb" })).toHaveCSS("opacity", "0.35");
    await expect(unit.getByRole("radio", { name: "kg" })).toHaveCSS("opacity", "1");
    const shadow = await unit.getByRole("radio", { name: "kg" }).evaluate((node) => getComputedStyle(node).boxShadow);
    // Every layer of the shadow is transparent (or there is none).
    expect(shadow.replace(/rgba\(0, 0, 0, 0\)[^,]*(,|$)/g, "").replace(/none/, "").trim(), name).toBe("");
  }
});

test("in forced colours the chosen unit is readable on the highlight", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "forced colours are emulated in Chromium only");
  await page.emulateMedia({ forcedColors: "active" });
  const chosen = unitOf(page, "Rice").getByRole("radio", { name: "g", exact: true });
  const other = unitOf(page, "Rice").getByRole("radio", { name: "oz" });
  // Out of forced colour adjustment, so no Canvas backplate hides the text; system colours for each state.
  await expect(chosen).toHaveCSS("forced-color-adjust", "none");
  const look = (locator: Locator) =>
    locator.evaluate((node) => {
      const style = getComputedStyle(node);
      return { color: style.color, background: style.backgroundColor };
    });
  const [checked, unchecked] = [await look(chosen), await look(other)];
  expect(checked.color).not.toBe(checked.background);
  expect(unchecked.color).not.toBe(unchecked.background);
  expect(checked.background).not.toBe(unchecked.background);
});

for (const theme of ["dark", "light"] as const) {
  test(`no axe violations in ${theme}`, async ({ page }) => {
    await openFixture(page, "unit-input", theme);
    await expectAccessible(page);
  });
}
