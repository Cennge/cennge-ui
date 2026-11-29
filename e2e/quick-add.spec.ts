import type { Locator } from "@playwright/test";
import { expect, expectAccessible, openFixture, test } from "./test";

test.beforeEach(async ({ page }) => {
  await openFixture(page, "quick-add");
});

/** A finger on phones, a mouse on desktops. */
async function press(chip: Locator, isMobile: boolean) {
  if (isMobile) await chip.tap();
  else await chip.click();
}

test("a labelled group of buttons, each named by its label and then its second line", async ({ page }) => {
  const water = page.getByRole("group", { name: "Water" });
  await expect(water.getByRole("button")).toHaveCount(7); // six amounts and Custom…
  const glass = water.getByRole("button", { name: /^250 ml/ });
  await expect(glass).toHaveAccessibleName("250 ml Glass");
  await expect(page.getByRole("group", { name: "Breakfast" }).getByRole("button", { name: /^Last dinner/ })).toBeDisabled();
});

test("a tap logs once, shows a check and is announced; a double tap does not log twice", async ({ page, isMobile }) => {
  const glass = page.getByRole("button", { name: /^250 ml/ });
  const total = page.getByTestId("water-total");
  await press(glass, isMobile);
  await expect(total).toHaveText("1000");
  await expect(glass).toHaveAttribute("data-added");
  await expect(page.locator('[data-slot="quick-add"]').first().getByRole("status")).toHaveText("Added 250 ml");

  // The check goes after a moment, and the chip logs again.
  await expect(glass).not.toHaveAttribute("data-added", { timeout: 3000 });
  await press(glass, isMobile);
  await expect(total).toHaveText("1250");

  // Two taps in a row, as fast as a double tap: the second lands inside the cooldown.
  const bottle = page.getByRole("button", { name: /^500 ml/ });
  if (isMobile) await bottle.evaluate((node: HTMLElement) => (node.click(), node.click()));
  else await bottle.dblclick();
  await expect(total).toHaveText("1750");
  await expect(bottle).toHaveAttribute("data-added");
});

test("Undo takes the entry back and is announced; focus on it returns to the chip", async ({ page }) => {
  const glass = page.getByRole("button", { name: /^250 ml/ });
  await glass.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("water-total")).toHaveText("1000");
  const undo = page.getByRole("button", { name: "Undo 250 ml" });
  await expect(undo).toHaveText("Undo");
  await expect(page.getByText("Added 250 ml", { exact: true }).first()).toBeVisible();

  await undo.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("water-total")).toHaveText("750");
  await expect(undo).toHaveCount(0);
  await expect(page.locator('[data-slot="quick-add"]').first().getByRole("status")).toHaveText("Removed 250 ml");
  await expect(glass).toBeFocused();
  await expect(glass).not.toHaveAttribute("data-added");
});

test("Undo leaves after five seconds unless the pointer or focus is on it", async ({ page, isMobile }) => {
  test.skip(isMobile, "the wait is the same on phones; hovering is a desktop thing");
  await page.clock.install();
  await page.getByRole("button", { name: /^250 ml/ }).click();
  const undo = page.getByRole("button", { name: "Undo 250 ml" });
  await undo.hover();
  await page.clock.runFor(8000);
  await expect(undo).toBeVisible();
  await page.mouse.move(0, 0);
  await page.clock.runFor(5100);
  // Fake time alone: a real five seconds would also have run out within the default wait.
  await expect(undo).toHaveCount(0, { timeout: 1000 });
});

test("a keyboard user reaches Undo at their own pace: it waits until focus leaves the group", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones have no Tab key");
  await page.clock.install();
  const water = page.locator('[data-slot="quick-add"]').first();
  const glass = water.getByRole("button", { name: /^250 ml/ });
  await glass.focus();
  await page.keyboard.press("Enter");
  const undo = page.getByRole("button", { name: "Undo 250 ml" });
  // 330, 500, 750, 1 L, Custom…, then Undo: a second on each, as when each chip is read out.
  for (let step = 0; step < 6; step++) {
    await page.clock.runFor(1500);
    await page.keyboard.press("Tab");
  }
  await expect(undo).toBeFocused();
  await page.clock.runFor(10_000);
  await expect(undo).toBeVisible();
  // Out of the group: now its five seconds run.
  await page.keyboard.press("Tab");
  await page.clock.runFor(4000);
  await expect(undo).toBeVisible();
  await page.clock.runFor(1100);
  await expect(undo).toHaveCount(0, { timeout: 1000 });
});

test("holding Enter on a chip logs one entry, not one per key repeat", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones have no keyboard");
  const glass = page.getByRole("button", { name: /^250 ml/ });
  await glass.focus();
  await page.keyboard.down("Enter");
  for (let repeat = 0; repeat < 30; repeat++) {
    await page.keyboard.down("Enter"); // auto-repeat
    await page.waitForTimeout(80);
  }
  await page.keyboard.up("Enter");
  await expect(page.getByTestId("water-total")).toHaveText("1000");
});

test("Undo is a full-size target on touch screens", async ({ page, isMobile }) => {
  await press(page.getByRole("button", { name: /^250 ml/ }), isMobile);
  const box = await page.getByRole("button", { name: "Undo 250 ml" }).boundingBox();
  if (isMobile) expect(box!.height).toBeGreaterThanOrEqual(44);
  else expect(box!.height).toBeGreaterThanOrEqual(24);
});

test("arrows walk the row, Home and End jump to its ends; the last chip scrolls fully into view", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones have no arrow keys");
  const list = page.getByRole("group", { name: "Water" });
  await list.getByRole("button", { name: /^150 ml/ }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(list.getByRole("button", { name: /^250 ml/ })).toBeFocused();
  await page.keyboard.press("End");
  const custom = list.getByRole("button", { name: "Custom…" });
  await expect(custom).toBeFocused();
  await expect(list).toHaveAttribute("data-more-start", "");
  await expect(list).not.toHaveAttribute("data-more-end", "");
  // Clear of the scroller's edges, with room for the focus ring.
  const [box, edge] = [await custom.boundingBox(), await list.boundingBox()];
  expect(box!.x + box!.width).toBeLessThanOrEqual(edge!.x + edge!.width - 3.5);
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("custom")).toHaveText("1");
  await page.keyboard.press("Home");
  await expect(list.getByRole("button", { name: /^150 ml/ })).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(list.getByRole("button", { name: /^150 ml/ })).toBeFocused();
});

test("in the grid, up and down move between rows and skip a disabled chip", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones have no arrow keys");
  const grid = page.getByRole("group", { name: "Breakfast" });
  const chips = grid.getByRole("button");
  const tops = await chips.evaluateAll((nodes) => nodes.map((node) => Math.round(node.getBoundingClientRect().top)));
  const perRow = tops.filter((top) => top === tops[0]).length;
  expect(perRow).toBeGreaterThan(1);
  await chips.first().focus();
  await page.keyboard.press("ArrowDown");
  await expect(chips.nth(perRow)).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(chips.first()).toBeFocused();
  await page.keyboard.press("End");
  await expect(grid.getByRole("button", { name: /^Same as yesterday/ })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("food-log")).toHaveText("yesterday");
});

test("the row scrolls sideways and fades at the edges that hide more; no scrollbar for a finger", async ({ page, isMobile }) => {
  const list = page.getByRole("group", { name: "Water" });
  await expect(list).not.toHaveAttribute("data-more-start", "");
  await expect(list).toHaveAttribute("data-more-end", "");
  expect(await list.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeGreaterThan(40);
  if (isMobile) {
    expect(await list.evaluate((node) => (node as HTMLElement).offsetHeight - node.clientHeight), "scrollbar height").toBe(0);
    await list.evaluate((node) => node.scrollBy({ left: 200 }));
  } else {
    await list.hover();
    await page.mouse.wheel(200, 0);
  }
  await expect(list).toHaveAttribute("data-more-start", "");
  await expect.poll(() => list.evaluate((node) => node.scrollLeft)).toBeGreaterThan(0);
});

test("a chip mounted later that makes the row overflow brings the fade", async ({ page }) => {
  const sets = page.getByRole("group", { name: "Sets" });
  await expect(sets).not.toHaveAttribute("data-more-end", "");
  await sets.evaluate((node) => {
    const wide = document.createElement("button");
    wide.textContent = "A chip wider than the row";
    wide.style.cssText = "flex-shrink:0;width:2000px";
    node.append(wide);
  });
  await expect(sets).toHaveAttribute("data-more-end", "");
});

test("the action chip is a plain button in the group", async ({ page, isMobile }) => {
  const custom = page.getByRole("group", { name: "Water" }).getByRole("button", { name: "Custom…" });
  await custom.scrollIntoViewIfNeeded();
  await press(custom, isMobile);
  await expect(page.getByTestId("custom")).toHaveText("1");
  await expect(page.getByTestId("water-total")).toHaveText("750");
});

for (const theme of ["dark", "light"] as const) {
  test(`no axe violations in ${theme}, at rest and just after an add`, async ({ page }) => {
    test.slow(); // two full axe runs
    await openFixture(page, "quick-add", theme);
    await expectAccessible(page);
    await page.getByRole("button", { name: /^250 ml/ }).click();
    await page.getByRole("button", { name: /^Oatmeal/ }).click();
    await page.getByRole("button", { name: /^10 reps/ }).click();
    await expectAccessible(page);
  });
}
