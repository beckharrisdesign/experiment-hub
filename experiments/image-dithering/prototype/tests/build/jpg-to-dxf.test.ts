// dither-expand-dxf: the converter page is complete for search and linked from the main page.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

const root = new URL("../..", import.meta.url).pathname;
const SITE = "https://dither.beckharrisdesign.com";
const attr = (html: string, re: RegExp) => html.match(re)?.[1] ?? null;
const decode = (s: string) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const text = (html: string) => decode(html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<\/?a\b[^>]*>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "));
const page = (dir: string, file: string) => readFileSync(join(root, dir, file), "utf8");

let html = "", home = "";
beforeAll(() => {
  html = page("dist", "jpg-to-dxf/index.html");
  home = page("dist", "index.html");
});

describe("/jpg-to-dxf/ for search", () => {
  it("has its own title, description, canonical and one H1", () => {
    expect(attr(html, /<title>([^<]*)<\/title>/)).toBe("JPG to DXF Converter — Free, Right Size, No Upload");
    const d = decode(attr(html, /<meta name="description" content="([^"]*)"/)!);
    expect(d.length).toBeGreaterThanOrEqual(120);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(attr(html, /<link rel="canonical" href="([^"]*)"/)).toBe(`${SITE}/jpg-to-dxf/`);
    expect(attr(html, /<meta property="og:url" content="([^"]*)"/)).toBe(`${SITE}/jpg-to-dxf/`);
    expect(html.match(/<h1[\s>]/g)?.length).toBe(1);
    expect(html).not.toContain("noindex");
  });

  it("covers the head terms in its copy, and nothing is uploaded in one line", () => {
    const t = text(html).toLowerCase();
    for (const phrase of ["jpg to dxf", "png to dxf", "image to dxf converter"]) expect(t).toContain(phrase);
    expect(t).toContain("nothing is uploaded. your image stays on your device.");
  });

  it("has a WebApplication and an FAQPage whose questions are all visible", () => {
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((x) => JSON.parse(x[1]));
    const app = blocks.find((b) => b["@type"] === "WebApplication");
    expect(app.url).toBe(`${SITE}/jpg-to-dxf/`);
    expect(app.name).toBe("JPG to DXF Converter");
    const faq = blocks.find((b) => b["@type"] === "FAQPage");
    expect(faq.mainEntity.length).toBeGreaterThanOrEqual(3);
    const visible = text(html);
    for (const q of faq.mainEntity) {
      expect(visible).toContain(q.name);
      expect(visible).toContain(q.acceptedAnswer.text);
    }
  });

  // tasks.md 5.11: named only once the import test (5.5) has passed in both.
  it("says which laser software it's for", () => {
    expect(text(html)).toContain("Which laser software is it for? LightBurn and xTool Creative Space.");
  });

  it("is in the sitemap", () => {
    expect(page("dist", "sitemap.xml")).toContain(`<loc>${SITE}/jpg-to-dxf/</loc>`);
  });
});

describe("links between the main page and the converter", () => {
  it("the main page links to it from the header, the explainer and a question", () => {
    expect(home.match(/href="\/jpg-to-dxf\/"/g)?.length).toBe(3);
    expect(text(home)).toContain("Need outlines to cut or score instead of dots to engrave? Use the JPG to DXF converter.");
    expect(text(home)).toContain("Can I get a DXF instead of a PNG?");
  });

  it("the converter links back, from the header and the copy", () => {
    expect(html.match(/<a href="\/"/g)?.length).toBe(2);
  });
});

describe("site header", () => {
  const nav = (h: string) => h.match(/<header class="site-header">[\s\S]*?<\/header>/)?.[0] ?? "";
  const links = (h: string) => [...nav(h).matchAll(/<a href="([^"]*)"[^>]*?(?:aria-current="([^"]*)")?[^>]*>([^<]*)<\/a>/g)].map((m) => [m[1], text(m[3])]);
  const current = (h: string) => nav(h).match(/<a href="([^"]*)"[^>]*aria-current="([^"]*)"/)?.slice(1);

  it("offers both conversions on every page", () => {
    for (const h of [home, html, page("dist", "slate/index.html")]) {
      expect(links(h)).toEqual([["/", "Dither & halftone"], ["/jpg-to-dxf/", "JPG to DXF"]]);
    }
  });

  it("marks the tool this page belongs to", () => {
    expect(current(home)).toEqual(["/", "page"]);
    expect(current(html)).toEqual(["/jpg-to-dxf/", "page"]);
    expect(current(page("dist", "slate/index.html"))).toEqual(["/", "true"]);
  });
});
