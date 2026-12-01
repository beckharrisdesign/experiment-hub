import { expect, test } from "@playwright/test";
import { expectRendered, step } from "./helpers";

// image-dithering-material-pages 1.2: a material page opens with its full preset.
async function reachExport(page: import("@playwright/test").Page) {
  await expectRendered(page, "Pick an effect", 8);
  const effect = step(page, "Pick an effect");
  await effect.getByRole("button", { name: "Floyd–Steinberg" }).click();
  await effect.getByRole("button", { name: /^Next/ }).click();
  await step(page, "Fine-tune").getByRole("button", { name: /^Next/ }).click();
  return step(page, "Export");
}

test("/slate/ reaches Export set for laser, slate and invert on", async ({ page }) => {
  await page.goto("/slate/");
  const exp = await reachExport(page);
  await expect(exp.getByRole("button", { name: "Laser" })).toHaveAttribute("aria-pressed", "true");
  await expect(exp.getByRole("button", { name: "Slate" })).toHaveAttribute("aria-pressed", "true");
  await expect(exp.getByRole("switch", { name: /Invert/ })).toBeChecked();
});

test("/acrylic/ reaches Export with mirror and invert on", async ({ page }) => {
  await page.goto("/acrylic/");
  const exp = await reachExport(page);
  await expect(exp.getByRole("button", { name: "Acrylic" })).toHaveAttribute("aria-pressed", "true");
  await expect(exp.getByRole("switch", { name: /Mirror/ })).toBeChecked();
  await expect(exp.getByRole("switch", { name: /Invert/ })).toBeChecked();
});
