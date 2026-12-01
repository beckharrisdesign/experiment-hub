// image-dithering-material-pages: one page per preset (tasks 1.1–1.5).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import presets from "../../src/data/presets.json";

const root = new URL("../..", import.meta.url).pathname;
const SITE = "https://dither-halftone-generator.vercel.app";
const attr = (html: string, re: RegExp) => html.match(re)?.[1] ?? null;
const decode = (s: string) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const text = (html: string) => decode(html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "));

type Page = { slug: string; title: string; description: string; advice?: string; faq?: { q: string; a: string }[] };
const MATERIALS = presets.materials as unknown as { id: string; label: string; why: string; page: Page }[];
const built = (slug: string) => join(root, "dist", slug, "index.html");
const html = (slug: string) => readFileSync(built(slug), "utf8");

describe("every preset produces a page (1.1)", () => {
  for (const m of MATERIALS) {
    it(`${m.page.slug}/ is built`, () => {
      expect(existsSync(built(m.page.slug))).toBe(true);
    });
  }
});

describe("each material page opens with its preset (1.2)", () => {
  for (const m of MATERIALS) {
    it(`${m.page.slug}/ hands the island its material`, () => {
      expect(attr(html(m.page.slug), /data-page-material="([^"]*)"/)).toBe(m.id);
    });
  }
});

describe("each material page is complete for search (1.5)", () => {
  for (const m of MATERIALS) {
    describe(m.page.slug, () => {
      it("has a title of at most 60 characters and a 120–160 character description", () => {
        const h = html(m.page.slug);
        const title = attr(h, /<title>([^<]*)<\/title>/);
        expect(title).toBeTruthy();
        expect(title!.length).toBeLessThanOrEqual(60);
        const d = attr(h, /<meta name="description" content="([^"]*)"/);
        expect(d!.length).toBeGreaterThanOrEqual(120);
        expect(d!.length).toBeLessThanOrEqual(160);
      });

      it("has a self-referencing canonical and matching og:url", () => {
        const h = html(m.page.slug);
        expect(attr(h, /<link rel="canonical" href="([^"]*)"/)).toBe(`${SITE}/${m.page.slug}/`);
        expect(attr(h, /<meta property="og:url" content="([^"]*)"/)).toBe(`${SITE}/${m.page.slug}/`);
      });

      it("has exactly one H1, the page title", () => {
        const h = html(m.page.slug);
        expect(h.match(/<h1[\s>]/g)?.length).toBe(1);
        expect(decode(attr(h, /<h1[^>]*>([^<]*)<\/h1>/) ?? "")).toBe(m.page.title);
      });

      it("has a WebApplication and an FAQPage of its own questions, all visible", () => {
        const h = html(m.page.slug);
        const blocks = [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((x) => JSON.parse(x[1]));
        expect(blocks.find((b) => b["@type"] === "WebApplication")?.url).toBe(`${SITE}/${m.page.slug}/`);
        const faq = blocks.find((b) => b["@type"] === "FAQPage");
        expect(faq.mainEntity.map((q: { name: string }) => q.name)).toEqual((m.page.faq ?? []).map((f) => f.q));
        const visible = text(h);
        for (const q of faq.mainEntity) {
          expect(visible).toContain(q.name);
          expect(visible).toContain(q.acceptedAnswer.text);
        }
      });
    });
  }
});

describe("each page says what's different, and that it's a starting point (1.3, 1.4)", () => {
  for (const m of MATERIALS) {
    it(`${m.page.slug}/ shows its why, its advice and the starting-point notice, and no glossary`, () => {
      const t = text(html(m.page.slug));
      expect(t).toContain(m.why);
      expect(m.page.advice).toBeTruthy();
      expect(t).toContain(m.page.advice!);
      expect(t.toLowerCase()).toContain("starting point");
      expect(t.toLowerCase()).toContain("scrap");
      expect(t).not.toContain("Error diffusion"); // the Terms glossary stays on the main page
    });

    it(`${m.page.slug}/ links to every other material page`, () => {
      const h = html(m.page.slug);
      for (const o of MATERIALS.filter((x) => x.id !== m.id)) expect(h).toContain(`href="/${o.page.slug}/"`);
    });
  }

  it("no two pages share an H1, advice or question", () => {
    const seen = { title: new Set<string>(), advice: new Set<string>(), q: new Set<string>() };
    for (const m of MATERIALS) {
      expect(seen.title.has(m.page.title)).toBe(false);
      seen.title.add(m.page.title);
      expect(seen.advice.has(m.page.advice ?? "")).toBe(false);
      seen.advice.add(m.page.advice ?? "");
      for (const f of m.page.faq ?? []) {
        expect(seen.q.has(f.q)).toBe(false);
        seen.q.add(f.q);
      }
    }
  });
});
