// dither-expand-dxf: the converter page, from load to download.
import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { type Page, expect, test } from "@playwright/test";
import { PNG } from "pngjs";
import { FIXTURE } from "./helpers";

/** A PNG with dark rectangles [x, y, w, h] on white, or on transparent. */
function logo(rects: [number, number, number, number][], { w = 200, h = 200, clear = false } = {}): Buffer {
  const png = new PNG({ width: w, height: h });
  for (let i = 0; i < w * h; i++) png.data.set(clear ? [0, 0, 0, 0] : [255, 255, 255, 255], i * 4);
  for (const [x0, y0, rw, rh] of rects) for (let y = y0; y < y0 + rh; y++) for (let x = x0; x < x0 + rw; x++) png.data.set([0, 0, 0, 255], (y * w + x) * 4);
  return PNG.sync.write(png);
}
const BAR = { name: "my bar.png", mimeType: "image/png", buffer: logo([[50, 80, 100, 50]]) };
const BLANK = { name: "blank.png", mimeType: "image/png", buffer: logo([]) };

const count = (page: Page) => page.locator("#outline-count");
const button = (page: Page) => page.getByRole("button", { name: "Download DXF" });
const width = (page: Page) => page.getByLabel("Width");

async function open(page: Page) {
  await page.goto("/jpg-to-dxf/");
  await expect(count(page)).toHaveText("14 outlines. The file will hold exactly these lines.");
}

async function dxf(page: Page) {
  const [d] = await Promise.all([page.waitForEvent("download"), button(page).click()]);
  const lines = readFileSync((await d.path())!, "utf8").split("\r\n");
  const at = (code: string) => lines.flatMap((l, i) => (i % 2 === 0 && l === code ? [Number(lines[i + 1])] : []));
  const from = lines.indexOf("ENTITIES");
  const xs = lines.flatMap((l, i) => (i > from && i % 2 === 0 && l === "10" ? [Number(lines[i + 1])] : []));
  return { name: d.suggestedFilename(), polylines: lines.filter((l) => l === "LWPOLYLINE").length, span: Math.max(...xs) - Math.min(...xs), unit: Number(lines[lines.indexOf("$INSUNITS") + 2]), codes: at("90").length };
}

test("sample logo: ready to download at 100 × 50 mm", async ({ page }) => {
  await open(page);
  await expect(page.locator("#finished-size")).toHaveText("Finished size: 100 × 50 mm (3.94 × 1.97 in)");
  expect(await dxf(page)).toMatchObject({ name: "sample-logo.dxf", polylines: 14, span: 100, unit: 4 });
});

test("own image, 4 in wide: the file spans exactly 4 and is labelled inches", async ({ page }) => {
  await open(page);
  await page.getByLabel("Choose an image").setInputFiles(BAR);
  await expect(count(page)).toHaveText("1 outline. The file will hold exactly these lines.");
  await page.getByRole("button", { name: "Inches" }).click();
  await width(page).fill("4");
  await width(page).blur();
  await expect(page.locator("#finished-size")).toHaveText("Finished size: 4 × 2 in (101.6 × 50.8 mm)");
  await expect(page.locator("#file-unit")).toHaveText("This file is in inches. If your laser software asks, choose inches.");
  expect(await dxf(page)).toMatchObject({ name: "my bar.dxf", polylines: 1, span: 4, unit: 1 });
});

test("switching units keeps the size, even there and back", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Inches" }).click();
  await expect(width(page)).toHaveValue("3.94");
  await expect(page.locator("#finished-size")).toHaveText("Finished size: 3.94 × 1.97 in (100 × 50 mm)");
  await page.getByRole("button", { name: "Millimetres" }).click();
  await expect(width(page)).toHaveValue("100");
});

test("a unit mix-up is questioned, not blocked, and fixed in one click", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Inches" }).click();
  await width(page).fill("100");
  await width(page).blur();
  await expect(page.getByText("Did you mean 100 mm?")).toBeVisible();
  await expect(button(page)).toBeEnabled();
  await page.getByRole("button", { name: "Use 100 mm" }).click();
  await expect(page.getByText("Did you mean")).toBeHidden();
  await expect(width(page)).toHaveValue("100");
  await expect(width(page)).toBeFocused();
  await expect(page.getByRole("button", { name: "Millimetres" })).toHaveAttribute("aria-pressed", "true");
});

test("moving the cut-off changes the outlines; nothing dark enough says so and turns Download off", async ({ page }) => {
  await open(page);
  const slider = page.getByLabel("Darkness cut-off");
  await slider.fill("0");
  await expect(page.getByText("No shapes found")).toBeVisible();
  await expect(count(page)).toHaveText("0 outlines");
  await expect(button(page)).toBeDisabled();
  await slider.fill("60");
  await expect(count(page)).toContainText("14 outlines");
  await expect(button(page)).toBeEnabled();
});

test("a blank image: no shapes, and no size left over from the last image", async ({ page }) => {
  await open(page);
  await page.getByLabel("Choose an image").setInputFiles(BLANK);
  await expect(page.getByText("No shapes found")).toBeVisible();
  await expect(page.locator("#finished-size")).toHaveText("");
  await expect(button(page)).toBeDisabled();
});

test("transparent areas count as white", async ({ page }) => {
  await open(page);
  await page.getByLabel("Choose an image").setInputFiles({ ...BAR, buffer: logo([[50, 80, 100, 50]], { clear: true }) });
  await expect(count(page)).toContainText("1 outline.");
});

test("not a JPG or PNG, or a broken one: says so and keeps the current image", async ({ page }) => {
  await open(page);
  const input = page.getByLabel("Choose an image");
  await input.setInputFiles({ name: "drawing.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg/>") });
  await expect(page.getByText("Use a JPG or PNG.")).toBeVisible();
  await expect(count(page)).toContainText("14 outlines");
  await input.setInputFiles({ name: "broken.png", mimeType: "image/png", buffer: Buffer.from("nope") });
  await expect(page.getByText("That image didn't open. Try another JPG or PNG.")).toBeVisible();
  await expect(button(page)).toBeEnabled();
  await input.setInputFiles(BAR);
  await expect(count(page)).toContainText("1 outline.");
  await expect(page.locator("#image-error")).toHaveText("");
});

test("keyboard only: image, cut-off, unit, width, download", async ({ page }) => {
  await open(page);
  const tabTo = async (l: ReturnType<Page["locator"]>) => {
    for (let i = 0; i < 30 && !(await l.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
    await expect(l).toBeFocused();
  };
  await tabTo(page.getByLabel("Choose an image"));
  await page.getByLabel("Choose an image").setInputFiles(BAR);
  await expect(count(page)).toContainText("1 outline.");
  await tabTo(page.getByLabel("Darkness cut-off"));
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#cutoff-value")).toHaveText("51%");
  await tabTo(page.getByRole("button", { name: "Inches" }));
  await page.keyboard.press("Enter");
  await tabTo(width(page));
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("4");
  await tabTo(button(page));
  const [d] = await Promise.all([page.waitForEvent("download"), page.keyboard.press("Enter")]);
  expect(d.suggestedFilename()).toBe("my bar.dxf");
});

test("axe: no violations on load, with a photo, with the size check, or with no shapes", async ({ page }) => {
  const axe = async () => expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target)}`)).toEqual([]);
  await open(page);
  await axe();
  await page.getByLabel("Choose an image").setInputFiles(FIXTURE);
  await expect(page.locator("#source-name")).toHaveText("photo.png");
  await expect(button(page)).toBeEnabled();
  await width(page).fill("4");
  await width(page).blur();
  await expect(page.getByText("Did you mean 4 in?")).toBeVisible();
  await axe();
  await page.getByLabel("Choose an image").setInputFiles(BLANK);
  await expect(page.getByText("No shapes found")).toBeVisible();
  await axe();
});

test("no request carries the image, its name or its outlines", async ({ page }) => {
  await open(page);
  const after: string[] = [];
  page.on("request", (r) => after.push(`${r.method()} ${r.url()}`));
  await page.getByLabel("Choose an image").setInputFiles(BAR);
  await expect(count(page)).toContainText("1 outline.");
  await dxf(page);
  expect(after.filter((r) => !r.startsWith("GET blob:"))).toEqual([]);
});
