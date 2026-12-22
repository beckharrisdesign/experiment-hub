// dither-expand-dxf 5b: the header stays in view, switches tools and never covers what has focus.
import AxeBuilder from "@axe-core/playwright";
import { type Page, expect, test } from "@playwright/test";

const header = (page: Page) => page.getByRole("banner");
const tool = (page: Page, name: string) => page.getByRole("navigation", { name: "Tools" }).getByRole("link", { name });

test("one click each way, by mouse and keyboard", async ({ page }) => {
  await page.goto("/");
  await tool(page, "JPG to DXF").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("JPG to DXF Converter");
  await expect(tool(page, "JPG to DXF")).toHaveAttribute("aria-current", "page");
  await page.keyboard.press("Tab"); // the header is the first stop on the page
  await expect(tool(page, "Dither & halftone")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dither & Halftone Generator");
});

for (const [w, h] of [[1024, 768], [480, 800], [320, 568]]) {
  test(`stays at the top and fits at ${w}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    for (const path of ["/", "/slate/", "/jpg-to-dxf/"]) {
      await page.goto(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
      await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
      expect((await header(page).boundingBox())!.y).toBe(0);
      const boxes = await Promise.all(["Dither & halftone", "JPG to DXF"].map((n) => tool(page, n).boundingBox()));
      expect(boxes[0]!.y).toBe(boxes[1]!.y);
      for (const b of boxes) expect(b!.height).toBeGreaterThanOrEqual(40);
    }
  });
}

test("tabbing backwards never puts focus under the header", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 500 });
  await page.goto("/jpg-to-dxf/");
  await expect(page.getByRole("button", { name: "Download DXF" })).toBeEnabled();
  await page.getByRole("button", { name: "Download DXF" }).focus();
  const bottom = (await header(page).boundingBox())!.height;
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Shift+Tab");
    const box = await page.evaluate(() => { const el = document.activeElement!; const r = (el.closest(".dropzone") ?? el).getBoundingClientRect(); return { top: r.top, inHeader: !!el.closest(".site-header") }; });
    if (!box.inHeader) expect(box.top).toBeGreaterThanOrEqual(bottom);
  }
});

test("axe: no violations on a material page with the header", async ({ page }) => {
  await page.goto("/slate/");
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
});
