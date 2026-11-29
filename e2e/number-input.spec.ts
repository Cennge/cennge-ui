import { expect, expectAccessible, openFixture, test } from "./test";
import type { Locator, Page } from "@playwright/test";

const field = (page: Page, name: string) => page.getByRole("spinbutton", { name });
/** The − / + buttons that belong to one field. */
const button = (page: Page, name: string, which: "Increase" | "Decrease") =>
  field(page, name).locator("xpath=..").getByRole("button", { name: which });

/**
 * Put a pointer down in the middle of `target` and keep it there. With a mouse on desktop; on phones a
 * real touch through the DevTools protocol in Chromium, and touch pointer events in WebKit, where
 * Playwright cannot hold a finger down.
 */
async function pressDown(page: Page, target: Locator, project: string) {
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  if (project === "chromium-mobile") {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    return {
      moveBy: (dx: number, dy: number) =>
        cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + dx, y: y + dy }] }),
      up: () => cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }),
    };
  }
  if (project === "webkit-mobile") {
    const fire = (type: string) =>
      target.dispatchEvent(type, { pointerId: 3, pointerType: "touch", isPrimary: true, button: 0, buttons: 1, clientX: x, clientY: y, bubbles: true });
    await fire("pointerdown");
    return { moveBy: null, up: () => fire("pointerup") };
  }
  await page.mouse.move(x, y);
  await page.mouse.down();
  return { moveBy: (dx: number, dy: number) => page.mouse.move(x + dx, y + dy, { steps: 4 }), up: () => page.mouse.up() };
}

const valueOf = async (target: Locator) => Number(await target.getAttribute("aria-valuenow"));

test.beforeEach(async ({ page }) => {
  await openFixture(page, "number-input");
});

test("refuses letters while typing and reports numbers", async ({ page }) => {
  const stars = field(page, "Stars");
  await stars.fill("");
  await expect(page.getByTestId("stars-value")).toHaveText("null");
  await stars.pressSequentially("4a2");
  await expect(stars).toHaveValue("42");
  await expect(page.getByTestId("stars-value")).toHaveText("42");
});

test("keyboard: arrows, PageUp/PageDown, Home/End", async ({ page }) => {
  const stars = field(page, "Stars");
  await stars.focus();
  await page.keyboard.press("ArrowUp");
  await expect(stars).toHaveValue("6");
  await page.keyboard.press("PageUp");
  await expect(stars).toHaveValue("16");
  await page.keyboard.press("PageDown");
  await page.keyboard.press("ArrowDown");
  await expect(stars).toHaveValue("5");
  await page.keyboard.press("End");
  await expect(stars).toHaveValue("100");
  await page.keyboard.press("ArrowUp");
  await expect(stars).toHaveValue("100");
  await page.keyboard.press("Home");
  await expect(stars).toHaveValue("0");
  await expect(stars).toHaveAttribute("aria-valuenow", "0");
});

test("clamps and formats when focus leaves", async ({ page }) => {
  const stars = field(page, "Stars");
  await stars.fill("5000");
  await stars.press("Tab");
  await expect(stars).toHaveValue("100");
  await expect(page.getByTestId("stars-value")).toHaveText("100");
});

test("decimal steps have no floating point noise", async ({ page }) => {
  const ratio = field(page, "Ratio");
  await ratio.focus();
  await page.keyboard.press("ArrowUp");
  await expect(ratio).toHaveValue("0.3");
  await page.keyboard.press("ArrowUp");
  await expect(ratio).toHaveValue("0.4");
  await expect(ratio).toHaveAttribute("aria-valuenow", "0.4");
});

test("ru-RU currency: decimal comma in, formatted roubles out", async ({ page }) => {
  const price = field(page, "Цена");
  await expect(price).toHaveValue(/^1\s500,00\s₽$/);
  await price.fill("2499,9");
  await price.press("Tab");
  await expect(price).toHaveValue(/^2\s499,90\s₽$/);
  await expect(price).toHaveAttribute("aria-valuenow", "2499.9");
});

test("buttons step without stealing focus", async ({ page, isMobile }) => {
  const stars = field(page, "Stars");
  await stars.focus();
  const increase = button(page, "Stars", "Increase");
  if (isMobile) await increase.tap();
  else await increase.click();
  await expect(stars).toHaveValue("6");
  await expect(stars).toBeFocused();
});

test("buttons are disabled at the bounds", async ({ page }) => {
  const stars = field(page, "Stars");
  await stars.focus();
  await page.keyboard.press("End");
  await expect(button(page, "Stars", "Increase")).toBeDisabled();
  await expect(button(page, "Stars", "Decrease")).toBeEnabled();
});

test("press and hold repeats, faster the longer it is held, then in big steps; release stops it", async ({ page }, testInfo) => {
  const energy = field(page, "Energy");
  // Each step as it lands, timed in the page: the test runner's own clock drifts under load.
  await energy.evaluate((node) => {
    const steps: [number, number][] = [];
    (window as unknown as { steps: typeof steps }).steps = steps;
    new MutationObserver(() => steps.push([performance.now(), Number(node.getAttribute("aria-valuenow"))])).observe(node, {
      attributeFilter: ["aria-valuenow"],
    });
  });
  const read = () => page.evaluate(() => (window as unknown as { steps: [number, number][] }).steps);
  const finger = await pressDown(page, button(page, "Energy", "Increase"), testInfo.project.name);
  await expect.poll(async () => {
    const steps = await read();
    return steps.length ? steps[steps.length - 1]![0] - steps[0]![0] : 0;
  }, { timeout: 10_000 }).toBeGreaterThan(3200);
  await finger.up();
  const steps = await read();
  const start = steps[0]![0];
  const gaps = steps.slice(1).map(([time], i) => ({ at: time - start, gap: time - steps[i]![0] }));
  // The tap's step, then a pause before the repeat starts.
  expect(gaps[0]!.gap).toBeGreaterThan(350);
  // Then repeats closer and closer together. Timers are coarse in some engines, so compare the middle.
  const fast = gaps.filter(({ at }) => at > 1200 && at < 2400).map(({ gap }) => gap).sort((a, b) => a - b);
  const median = fast[Math.floor(fast.length / 2)]!;
  expect(median).toBeLessThan(gaps[1]!.gap);
  expect(median).toBeLessThan(gaps[0]!.gap / 3);
  // Held past 2.5 s, it moves by largeStep (100 here) along round hundreds.
  const late = steps.filter(([time]) => time - start > 2800).map(([, value]) => value);
  expect(late.length).toBeGreaterThan(0);
  for (const value of late) expect(value % 100).toBe(0);
  const afterRelease = await valueOf(energy);
  await page.waitForTimeout(400);
  expect(await valueOf(energy)).toBe(afterRelease);
});

test("a hold stops at the bound and greys that button out", async ({ page }, testInfo) => {
  const reps = field(page, "Reps");
  const finger = await pressDown(page, button(page, "Reps", "Increase"), testInfo.project.name);
  await expect(reps).toHaveAttribute("aria-valuenow", "50", { timeout: 8000 });
  await expect(button(page, "Reps", "Increase")).toBeDisabled();
  await finger.up();
  await expect(reps).toHaveValue("50");
});

test("a pointer sliding off the button stops the repeat", async ({ page }, testInfo) => {
  const finger = await pressDown(page, button(page, "Energy", "Increase"), testInfo.project.name);
  test.skip(!finger.moveBy, "WebKit in Playwright cannot move a held finger");
  await page.waitForTimeout(700);
  await finger.moveBy!(-120, 0);
  const afterMove = await valueOf(field(page, "Energy"));
  await page.waitForTimeout(500);
  expect(await valueOf(field(page, "Energy"))).toBe(afterMove);
  await finger.up();
});

test.describe("stepper at the sides", () => {
  test("− before the value, + after it, the value centred, 44px targets", async ({ page }) => {
    const weight = field(page, "Weight");
    const input = (await weight.boundingBox())!;
    const minus = (await button(page, "Weight", "Decrease").boundingBox())!;
    const plus = (await button(page, "Weight", "Increase").boundingBox())!;
    expect(minus.x + minus.width).toBeLessThanOrEqual(input.x + 1);
    expect(plus.x).toBeGreaterThanOrEqual(input.x + input.width - 1);
    for (const box of [minus, plus]) {
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    await expect(weight).toHaveCSS("text-align", "center");
    // Small fields keep targets well over the 24px minimum.
    const small = (await button(page, "Sets", "Increase").boundingBox())!;
    expect(Math.min(small.width, small.height)).toBeGreaterThanOrEqual(32);
  });

  test("a tap steps by a 2.5 kg plate and does not open the keyboard", async ({ page, isMobile }) => {
    const weight = field(page, "Weight");
    const plus = button(page, "Weight", "Increase");
    if (isMobile) await plus.tap();
    else await plus.click();
    await expect(weight).toHaveValue("62.5 kg");
    await expect(page.getByTestId("weight-value")).toHaveText("62.5");
    await expect(weight).not.toBeFocused();
    const minus = button(page, "Weight", "Decrease");
    if (isMobile) await minus.tap();
    else await minus.click();
    if (isMobile) await minus.tap();
    else await minus.click();
    await expect(weight).toHaveValue("57.5 kg");
  });

  test("a typed weight steps back onto the 2.5 kg grid", async ({ page }) => {
    const weight = field(page, "Weight");
    await weight.fill("61");
    await page.keyboard.press("ArrowUp");
    await expect(weight).toHaveValue("62.5 kg");
    await weight.fill("61");
    await page.keyboard.press("ArrowDown");
    await expect(weight).toHaveValue("60 kg");
    await page.keyboard.press("PageUp");
    await expect(weight).toHaveAttribute("aria-valuenow", "85");
  });

  test("screen readers get the value with its unit, and named buttons that control the field", async ({ page }) => {
    const weight = field(page, "Weight");
    await expect(weight).toHaveAttribute("aria-valuetext", "60 kg");
    const id = await weight.getAttribute("id");
    for (const name of ["Decrease", "Increase"] as const) {
      await expect(button(page, "Weight", name)).toHaveAttribute("aria-controls", id!);
      await expect(button(page, "Weight", name)).toHaveAttribute("tabindex", "-1");
    }
  });

  for (const width of [360, 390]) {
    test(`a long value still fits between the buttons in half of a ${width}px phone`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      const weight = field(page, "Weight");
      await weight.fill("142.5");
      await weight.press("Tab");
      await expect(weight).toHaveValue("142.5 kg");
      const fits = await weight.evaluate((node) => (node as HTMLInputElement).scrollWidth <= (node as HTMLInputElement).clientWidth);
      expect(fits).toBe(true);
      // The buttons gave up width, not height, and are still a good target.
      for (const name of ["Decrease", "Increase"] as const) {
        const box = (await button(page, "Weight", name).boundingBox())!;
        expect(box.width).toBeGreaterThanOrEqual(32);
        expect(box.height).toBeGreaterThanOrEqual(44);
      }
    });
  }

  test("a unit beside the value stays centred with it", async ({ page }) => {
    const reps = field(page, "Reps");
    const wrapper = (await reps.locator("xpath=..").boundingBox())!;
    const value = (await reps.boundingBox())!;
    const unit = (await reps.locator("xpath=..").getByText("reps", { exact: true }).boundingBox())!;
    expect(unit.x).toBeGreaterThanOrEqual(value.x + value.width - 1);
    const middle = (value.x + unit.x + unit.width) / 2;
    expect(Math.abs(middle - (wrapper.x + wrapper.width / 2))).toBeLessThan(4);
  });
});

test("forms receive the clamped raw number, even when submitted with Enter", async ({ page }) => {
  const budget = field(page, "Budget");
  await budget.fill("50000");
  await budget.press("Enter");
  await expect(page.getByTestId("submitted")).toHaveText('{"budget":"20000"}');
  await expect(budget).toHaveValue("20,000");
});

test("disabled field cannot be edited or stepped", async ({ page }) => {
  const disabled = field(page, "Disabled");
  await expect(disabled).toBeDisabled();
  await expect(button(page, "Disabled", "Increase")).toBeDisabled();
});

test("mobile keyboards get a decimal keypad when negatives are not allowed", async ({ page }) => {
  await expect(field(page, "Stars")).toHaveAttribute("inputmode", "decimal");
});

for (const theme of ["dark", "light"] as const) {
  test(`passes axe in the ${theme} theme`, async ({ page }) => {
    await openFixture(page, "number-input", theme);
    await expectAccessible(page);
  });
}
