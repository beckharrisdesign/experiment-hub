/**
 * The static sites the hub serves (bde-dither-on-hub 3.8–3.10): middleware
 * maps Best Day Ever's and Dither's addresses onto their built files in
 * `public/_sites/<slug>/`, redirects their old addresses, and sends each
 * site's CSP.
 */
import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "@/middleware";
import { routeStaticSite, sitePath } from "@/lib/static-sites";
import site from "@/experiments/best-day-ever/landing/site.json";

const LABS = "https://labs.beckharrisdesign.com";
const DITHER = "https://dither.beckharrisdesign.com";

const get = (url: string) => middleware(new NextRequest(url));
const rewrite = (res: Response) => {
  const to = res.headers.get("x-middleware-rewrite");
  return to ? new URL(to).pathname : null;
};
const csp = (res: Response) => {
  const value = res.headers.get("content-security-policy") ?? "";
  return Object.fromEntries(
    value.split("; ").map((d) => {
      const [name, ...values] = d.split(" ");
      return [name, values];
    }),
  ) as Record<string, string[]>;
};

describe("sitePath", () => {
  it("maps a folder to its index.html and leaves files alone", () => {
    expect(sitePath("/")).toBe("/index.html");
    expect(sitePath("/wood")).toBe("/wood/index.html");
    expect(sitePath("/wood/")).toBe("/wood/index.html");
    expect(sitePath("/_astro/engine.worker-BijXtcpC.js")).toBe("/_astro/engine.worker-BijXtcpC.js");
    expect(sitePath("/sitemap.xml")).toBe("/sitemap.xml");
  });
});

describe("serving the built files (3.8)", () => {
  it("serves Best Day Ever's index and its files under /best-day-ever/", async () => {
    expect(rewrite(await get(`${LABS}/best-day-ever/`))).toBe("/_sites/best-day-ever/index.html");
    expect(rewrite(await get(`${LABS}/best-day-ever/script.js`))).toBe("/_sites/best-day-ever/script.js");
    expect(rewrite(await get(`${LABS}/best-day-ever/config.js`))).toBe("/_sites/best-day-ever/config.js");
  });

  it("serves Dither's pages and files on its host", async () => {
    expect(rewrite(await get(`${DITHER}/`))).toBe("/_sites/image-dithering/index.html");
    expect(rewrite(await get(`${DITHER}/wood/`))).toBe("/_sites/image-dithering/wood/index.html");
    expect(rewrite(await get(`${DITHER}/wood`))).toBe("/_sites/image-dithering/wood/index.html");
    expect(rewrite(await get(`${DITHER}/sitemap.xml`))).toBe("/_sites/image-dithering/sitemap.xml");
    expect(rewrite(await get(`${DITHER}/robots.txt`))).toBe("/_sites/image-dithering/robots.txt");
    expect(rewrite(await get(`${DITHER}/_astro/engine.worker-BijXtcpC.js`))).toBe(
      "/_sites/image-dithering/_astro/engine.worker-BijXtcpC.js",
    );
  });

  it("serves Best Day Ever at the root of its own host, with its CSP", async () => {
    const BDE = "https://bestdayever.beckharrisdesign.com";
    expect(rewrite(await get(`${BDE}/`))).toBe("/_sites/best-day-ever/index.html");
    expect(rewrite(await get(`${BDE}/script.js`))).toBe("/_sites/best-day-ever/script.js");
    expect(rewrite(await get(`${BDE}/admin`))).toBe("/_sites/best-day-ever/admin/index.html");
    expect(csp(await get(`${BDE}/`))["connect-src"]).toContain(new URL(site.supabaseUrl).origin);
    for (const path of ["/api/analytics/surfaces", "/_hub/tag.js"]) {
      expect(rewrite(await get(`${BDE}${path}`)), path).toBeNull();
    }
  });

  it("keeps a trailing slash on Dither's pages: its canonical URLs end in one", async () => {
    const res = await get(`${DITHER}/wood/`);
    expect(res.headers.get("location")).toBeNull();
  });

  it("keeps the query string", async () => {
    const to = (await get(`${DITHER}/?utm_source=google`)).headers.get("x-middleware-rewrite");
    expect(to).toContain("utm_source=google");
  });

  it("lets the surface map, the hub's tag and Next's assets through on Dither's host", async () => {
    for (const path of ["/api/analytics/surfaces", "/_hub/tag.js", "/_next/static/chunks/main.js"]) {
      const res = await get(`${DITHER}${path}`);
      expect(rewrite(res), path).toBeNull();
      expect(res.headers.get("location"), path).toBeNull();
    }
  });

  it("never shows a hub page on Dither's host, gated or not", async () => {
    expect(rewrite(await get(`${DITHER}/admin`))).toBe("/_sites/image-dithering/admin/index.html");
    expect(rewrite(await get(`${DITHER}/pdf-metadata-viewer`))).toBe(
      "/_sites/image-dithering/pdf-metadata-viewer/index.html",
    );
  });

  it("leaves the hub's own pages alone", async () => {
    const res = await get(`${LABS}/experiments`);
    expect(rewrite(res)).toBeNull();
    expect(res.headers.get("location")).toBeNull();
  });
});

describe("old addresses (3.9)", () => {
  const location = async (url: string) => {
    const res = await get(url);
    expect(res.status).toBe(308);
    return res.headers.get("location");
  };

  it("adds the slash to /best-day-ever, which loads script.js by a relative path", async () => {
    expect(await location(`${LABS}/best-day-ever?utm_source=x`)).toBe(`${LABS}/best-day-ever/?utm_source=x`);
  });

  it("sends the stale /landing/best-day-ever/ copy to /best-day-ever/", async () => {
    expect(await location(`${LABS}/landing/best-day-ever/`)).toBe(`${LABS}/best-day-ever/`);
    expect(await location(`${LABS}/landing/best-day-ever/index.html`)).toBe(`${LABS}/best-day-ever/`);
  });

  it("sends labs /dither/* to Dither's host", async () => {
    expect(await location(`${LABS}/dither`)).toBe(`${DITHER}/`);
    expect(await location(`${LABS}/dither/wood/?a=1`)).toBe(`${DITHER}/wood/?a=1`);
  });

  it("still strips a trailing slash from hub pages, as Next.js did", async () => {
    expect(await location(`${LABS}/experiments/`)).toBe(`${LABS}/experiments`);
    expect(await location(`${LABS}/experiments/abc/?x=1`)).toBe(`${LABS}/experiments/abc?x=1`);
  });
});

describe("each site's CSP (3.10)", () => {
  it("lets Best Day Ever load its CDNs and call its Supabase project", async () => {
    const policy = csp(await get(`${LABS}/best-day-ever/`));
    expect(policy["script-src"]).toEqual(
      expect.arrayContaining(["https://cdn.tailwindcss.com", "https://cdn.jsdelivr.net", "https://www.googletagmanager.com"]),
    );
    expect(policy["connect-src"]).toContain(new URL(site.supabaseUrl).origin);
    expect(policy["connect-src"]).toContain("https://analytics.google.com");
    expect(policy["worker-src"]).toBeUndefined();
  });

  it("lets Dither start its worker", async () => {
    const res = await get(`${DITHER}/`);
    const policy = csp(res);
    expect(policy["worker-src"]).toEqual(["'self'"]);
    expect(policy["script-src"]).not.toContain("https://cdn.tailwindcss.com");
    expect(policy["frame-ancestors"]).toEqual(["'none'"]);
    expect(res.headers.get("x-frame-options")).toBe("DENY");
  });

  it("keeps the hub's own pages on next.config's policy, which leaves the sites out", async () => {
    expect((await get(`${LABS}/experiments`)).headers.get("content-security-policy")).toBeNull();

    const nextConfig = (await import("@/next.config.js")).default;
    const rules = await nextConfig.headers!();
    const hub = rules.find((r: { source: string }) => r.source.startsWith("/((?!pdf-metadata-viewer"))!;
    expect(hub.source).toContain("best-day-ever");
    expect(hub.missing).toEqual([
      { type: "host", value: "dither.beckharrisdesign.com" },
      { type: "host", value: "bestdayever.beckharrisdesign.com" },
    ]);
    expect(nextConfig.skipTrailingSlashRedirect).toBe(true);
  });
});

describe("routeStaticSite with an unknown host", () => {
  it("lets a Host named like an Object property fall through to the hub", () => {
    for (const host of ["constructor", "toString", "__proto__"]) {
      expect(routeStaticSite(new NextRequest(`https://${host}/`), host)).toBeNull();
    }
  });
});
