import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import presets from "../../src/data/presets.json";

const root = new URL("../..", import.meta.url).pathname;
const read = (dir: string, file: string) => readFileSync(join(root, dir, file), "utf8");
const attr = (html: string, re: RegExp) => html.match(re)?.[1] ?? null;
const SITE = "https://dither.beckharrisdesign.com";
const decode = (s: string) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

let html = "";
beforeAll(() => {
  html = read("dist", "index.html");
  // A second build with a base path, to prove the base is configurable.
  // Vitest sets BASE_URL and NODE_ENV=test in its own process; the child build must not inherit them.
  const { BASE_URL: _b, NODE_ENV: _n, VITEST: _v, ...env } = process.env;
  execSync("npx astro build --outDir dist-base", { cwd: root, env: { ...env, BASE_PATH: "/dither" }, stdio: "pipe" });
});

describe("built page (test 19)", () => {
  it("has a <title> of at most 60 characters", () => {
    const title = attr(html, /<title>([^<]*)<\/title>/);
    expect(title).toBeTruthy();
    expect(decode(title!).length).toBeLessThanOrEqual(60); // as shown: "&amp;" is one character
  });

  // dither-expand-dxf 4.1
  it("names what people search for in its title, H1 or intro", () => {
    const title = decode(attr(html, /<title>([^<]*)<\/title>/)!);
    expect(title).toBe("Image Dithering & Halftone Generator — Free, In Your Browser");
    const hero = decode(attr(html, /<header class="hero">([\s\S]*?)<\/header>/)!.replace(/<[^>]+>/g, ""));
    for (const term of ["image dithering", "dither effect", "halftone generator"]) expect(`${title} ${hero}`.toLowerCase()).toContain(term);
  });

  it("links the intro's halftone generator to the tool with Halftone selected, under any base path", () => {
    expect(html).toContain('<a href="/?effect=halftone#step-effect" data-open-halftone>halftone generator</a>');
    expect(read("dist-base", "index.html")).toContain('<a href="/dither/?effect=halftone#step-effect" data-open-halftone>halftone generator</a>');
  });

  it("has a meta description of 120–160 characters", () => {
    const d = attr(html, /<meta name="description" content="([^"]*)"/);
    expect(d).toBeTruthy();
    expect(d!.length).toBeGreaterThanOrEqual(120);
    expect(d!.length).toBeLessThanOrEqual(160);
  });

  it("has a canonical URL", () => {
    expect(attr(html, /<link rel="canonical" href="([^"]*)"/)).toBe(`${SITE}/`);
  });

  it("carries the Search Console verification tags for both properties", () => {
    const tags = [...html.matchAll(/<meta name="google-site-verification" content="([^"]*)"/g)].map((m) => m[1]);
    expect(tags).toContain("y0u7rG7N01At5V2n3n1Irv9RH1kfNjQSewYY_MtzX2Q"); // https://dither-halftone-generator.vercel.app/
    expect(tags).toContain("Cw_AweXLDnkE0-1aCV_RhxqeItzpWdOMqlNpawtkEY8"); // https://dither.beckharrisdesign.com/
  });

  it("has exactly one H1", () => {
    expect(html.match(/<h1[\s>]/g)?.length).toBe(1);
  });

  it("has JSON-LD that parses: a free WebApplication and an FAQPage matching the visible questions", () => {
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    const app = blocks.find((b) => b["@type"] === "WebApplication");
    expect(app).toBeTruthy();
    expect(app.name).toBe("Dither & Halftone Generator");
    expect(app.offers.price).toBe("0");
    expect(app.url).toBe(`${SITE}/`);
    const faq = blocks.find((b) => b["@type"] === "FAQPage");
    expect(faq.mainEntity.length).toBeGreaterThanOrEqual(4);
    const visible = decode(html.replace(/<[^>]+>/g, " "));
    for (const q of faq.mainEntity) {
      expect(visible).toContain(q.name);
      expect(visible).toContain(q.acceptedAnswer.text);
    }
  });

  it("names the three target phrases in people-first copy", () => {
    const text = decode(html.replace(/<[^>]+>/g, " ")).toLowerCase();
    for (const phrase of ["image dithering", "dither effect", "halftone generator"]) expect(text).toContain(phrase);
  });

  it("has Open Graph tags and a 1200×630 share image", () => {
    expect(attr(html, /<meta property="og:title" content="([^"]*)"/)).toBeTruthy();
    expect(attr(html, /<meta property="og:description" content="([^"]*)"/)).toBeTruthy();
    expect(attr(html, /<meta name="twitter:card" content="([^"]*)"/)).toBe("summary_large_image");
    const img = attr(html, /<meta property="og:image" content="([^"]*)"/);
    expect(img).toBe(`${SITE}/og.png`);
    const png = readFileSync(join(root, "dist", "og.png"));
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  });
});

describe("sitemap and robots (test 20)", () => {
  it("sitemap.xml includes the page URL", () => {
    expect(read("dist", "sitemap.xml")).toContain(`<loc>${SITE}/</loc>`);
  });
  it("sitemap.xml lists every material page (image-dithering-material-pages 1.6)", () => {
    const xml = read("dist", "sitemap.xml");
    const slugs = presets.materials.map((m: { page: { slug: string } }) => m.page.slug);
    for (const s of slugs) expect(xml).toContain(`<loc>${SITE}/${s}/</loc>`);
    expect(xml.match(/<loc>/g)?.length).toBe(2 + slugs.length); // the main page and /jpg-to-dxf/
  });
  it("robots.txt references the sitemap", () => {
    expect(read("dist", "robots.txt")).toMatch(new RegExp(`^Sitemap: ${SITE}/sitemap.xml$`, "m"));
  });
});

describe("configurable base path", () => {
  it("canonical, sitemap and robots follow BASE_PATH", () => {
    const b = read("dist-base", "index.html");
    expect(attr(b, /<link rel="canonical" href="([^"]*)"/)).toBe(`${SITE}/dither/`);
    expect(read("dist-base", "sitemap.xml")).toContain(`<loc>${SITE}/dither/</loc>`);
    expect(read("dist-base", "robots.txt")).toContain(`Sitemap: ${SITE}/dither/sitemap.xml`);
    expect(existsSync(join(root, "dist-base", "og.png"))).toBe(true);
  });

  it("material pages, their links and the sitemap follow BASE_PATH", () => {
    const s = read("dist-base", "slate/index.html");
    expect(attr(s, /<link rel="canonical" href="([^"]*)"/)).toBe(`${SITE}/dither/slate/`);
    expect(read("dist-base", "sitemap.xml")).toContain(`<loc>${SITE}/dither/slate/</loc>`);
    expect(read("dist-base", "index.html")).toContain('href="/dither/slate/"');
  });

  it("the converter page, its sample and its links follow BASE_PATH (dither-expand-dxf)", () => {
    const c = read("dist-base", "jpg-to-dxf/index.html");
    expect(attr(c, /<link rel="canonical" href="([^"]*)"/)).toBe(`${SITE}/dither/jpg-to-dxf/`);
    expect(c).toContain('data-sample="/dither/sample-logo.png"');
    expect(existsSync(join(root, "dist-base", "sample-logo.png"))).toBe(true);
    expect(read("dist-base", "index.html")).toContain('href="/dither/jpg-to-dxf/"');
  });
});

describe("main page leads to the material pages (image-dithering-material-pages 1.8)", () => {
  it("each heading in Settings by material is a plain link to its page", () => {
    const section = html.match(/<h2[^>]*>Settings by material[\s\S]*?<\/section>/)?.[0] ?? "";
    expect(section).not.toBe("");
    for (const m of presets.materials as { label: string; page: { slug: string } }[]) {
      expect(section).toMatch(new RegExp(`<a [^>]*href="/${m.page.slug}/"[^>]*>[^<]*${m.label}`));
    }
  });

  it("the main page hands the island no page material", () => {
    expect(html).not.toContain("data-page-material");
  });
});

describe("custom domain (dither.beckharrisdesign.com)", () => {
  it("vercel.json permanently redirects the old vercel.app host, path kept", () => {
    const cfg = JSON.parse(readFileSync(join(root, "vercel.json"), "utf8"));
    const r = cfg.redirects.find((x: { has?: { type: string; value: string }[] }) =>
      x.has?.some((h) => h.type === "host"));
    expect(r).toBeTruthy();
    // Vercel reads `has.value` as a regular expression: dots escaped and anchored, so only the
    // exact old host matches, not preview URLs or look-alikes (Copilot review, PR #687).
    const host = new RegExp(r.has[0].value);
    expect(r.has[0].value).toBe("^dither-halftone-generator\\.vercel\\.app$");
    expect(host.test("dither-halftone-generator.vercel.app")).toBe(true);
    for (const other of ["dither-halftone-generatorXvercelXapp", "dither-halftone-generator-abc123-katy-beckharrisdes-projects.vercel.app", "x.dither-halftone-generator.vercel.app.evil.com"]) {
      expect(host.test(other)).toBe(false);
    }
    // `/:path*` skipped paths ending in "/" (every page here: "/", "/slate/"), so they stayed on the
    // old host while files redirected; checked live 2026-12-01. The regex form matches every path.
    expect(r.source).toBe("/(.*)");
    expect(r.destination).toBe("https://dither.beckharrisdesign.com/$1");
    const src = new RegExp(`^${r.source}$`);
    for (const path of ["/", "/slate/", "/sitemap.xml", "/og.png"]) {
      const m = path.match(src);
      expect(m).toBeTruthy();
      expect(r.destination.replace("$1", m![1])).toBe(`https://dither.beckharrisdesign.com${path}`);
    }
    expect(r.permanent).toBe(true);
  });
});
