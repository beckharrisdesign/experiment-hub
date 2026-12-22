import { expect, test, type Page } from "@playwright/test";
import { expectRendered, FIXTURE, step } from "./helpers";

// dither-expand-dxf 4.3: "halftone generator" in the home intro opens step 2 with Halftone selected.
async function expectHalftoneOpen(page: Page) {
  const effect = step(page, "Pick an effect");
  await expect(effect.getByRole("button", { name: "Halftone", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(effect.getByRole("button", { name: "Dither", exact: true })).toHaveAttribute("aria-pressed", "false");
  await expectRendered(page, "Pick an effect", 8);
  await expect(effect.getByText("Your image as eight halftone screens.")).toBeVisible();
  // At the top of the view, and clear of the sticky header.
  const header = (await page.locator(".site-header").boundingBox())!;
  await expect.poll(async () => (await effect.boundingBox())!.y).toBeLessThan(header.height + 60);
  expect((await effect.boundingBox())!.y).toBeGreaterThanOrEqual(header.height);
}

const link = (page: Page) => page.getByRole("link", { name: "halftone generator" });

for (const width of [1024, 480]) {
  test(`one click opens Halftone at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await expectRendered(page, "Pick an effect", 8);
    await link(page).click();
    await expectHalftoneOpen(page);
  });
}

test("works by keyboard, and moves focus to the step", async ({ page }) => {
  await page.goto("/");
  await expectRendered(page, "Pick an effect", 8);
  await link(page).focus();
  await page.keyboard.press("Enter");
  await expectHalftoneOpen(page);
  await expect(page.getByRole("heading", { name: "Pick an effect" })).toBeFocused();
});

test("keeps an image that's already been added", async ({ page }) => {
  await page.goto("/");
  await page.locator("#file").setInputFiles(FIXTURE);
  await expect(page.locator("#source-name")).toHaveText("photo.png");
  await expectRendered(page, "Pick an effect", 8);
  await link(page).click();
  await expectHalftoneOpen(page);
  await expect(page.locator("#source-name")).toHaveText("photo.png");
});

test("the link's address opens Halftone on its own, as in a new tab", async ({ page }) => {
  await page.goto("/?effect=halftone#step-effect");
  await expectHalftoneOpen(page);
});
