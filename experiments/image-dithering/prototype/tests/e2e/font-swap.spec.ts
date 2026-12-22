import { expect, test } from "@playwright/test";

// Text must wrap the same before and after Inter arrives, or everything below it jumps. Lighthouse
// checks one width; this covers common phone widths, with Inter held back.
for (const path of ["/", "/jpg-to-dxf/", "/slate/"]) {
  for (const width of [375, 390, 412, 430]) {
    test(`nothing jumps when Inter loads late: ${path} at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 823 });
      // A machine with Inter installed would hide the problem, so the last-resort font is a wide one.
      await page.route(/\.css$/, async (route) => {
        const response = await route.fetch();
        const css = await response.text();
        await route.fulfill({ response, body: css.replace(/ui-sans-serif,\s*system-ui,\s*sans-serif/g, '"DejaVu Sans"') });
      });
      let release = () => {};
      const held = new Promise<void>((resolve) => { release = resolve; });
      await page.route(/inter-latin-wght.*\.woff2$/, async (route) => { await held; await route.continue(); });
      await page.addInitScript(() => {
        (window as unknown as { cls: number }).cls = 0;
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) (window as unknown as { cls: number }).cls += (e as unknown as { value: number }).value;
        }).observe({ type: "layout-shift", buffered: true });
      });
      await page.goto(path, { waitUntil: "commit" });
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.waitForTimeout(300); // let the stand-in font paint
      release();
      await page.waitForLoadState("load");
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(300);
      expect(await page.evaluate(() => (window as unknown as { cls: number }).cls)).toBeLessThan(0.05);
    });
  }
}
