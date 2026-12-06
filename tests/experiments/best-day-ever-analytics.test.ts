/**
 * Best Day Ever's waitlist page (instrument-level-one 3.1–3.4): its events
 * come only from its own list, its traffic label follows the hub's order, and
 * the build puts the production property only on the production deploy.
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import events from "../../experiments/best-day-ever/landing/analytics-events.json";

const require = createRequire(import.meta.url);
const landing = path.resolve(__dirname, "../../experiments/best-day-ever/landing");
const traffic = require(path.join(landing, "traffic.js"));
const build = require(path.join(landing, "scripts/build.js"));

describe("Best Day Ever event list", () => {
  it("lists its slug and the three waitlist events", () => {
    expect(events.slug).toBe("best-day-ever");
    expect(events.events).toEqual(["bde_waitlist_form_started", "bde_waitlist_joined", "bde_waitlist_error"]);
  });

  it("script.js sends only names from the list, and sends each of them", () => {
    const script = readFileSync(path.join(landing, "script.js"), "utf8");
    const sent = [...script.matchAll(/track\("([a-z_]+)"/g)].map((m) => m[1]);
    expect(new Set(sent)).toEqual(new Set(events.events));
    expect(script).not.toContain("form_submission");
  });
});

describe("Best Day Ever traffic label", () => {
  it("is dev off the production deploy, whatever the URL says", () => {
    expect(traffic.classify(false, "?as=me", "me")).toBe("dev");
  });

  it("is internal with ?as=me, or a stored me", () => {
    expect(traffic.classify(true, "?as=me", null)).toBe("internal");
    expect(traffic.classify(true, "", "me")).toBe("internal");
  });

  it("lets ?as=visitor win over a stored me", () => {
    expect(traffic.classify(true, "?as=visitor", "me")).toBe("visitor");
  });

  it("is visitor otherwise", () => {
    expect(traffic.classify(true, "", null)).toBe("visitor");
    expect(traffic.classify(true, "?as=someone", "junk")).toBe("visitor");
  });

  it("treats a malformed ?as= as no choice instead of throwing", () => {
    expect(traffic.asSwitch("?as=%")).toBeNull();
    expect(traffic.classify(true, "?as=%", null)).toBe("visitor");
    expect(traffic.classify(true, "?as=%E0%A4%A", "me")).toBe("internal");
  });

  it("remembers ?as=me in this browser", () => {
    window.localStorage.clear();
    window.history.replaceState(null, "", "/?as=me");
    expect(traffic.current(true)).toBe("internal");
    window.history.replaceState(null, "", "/");
    expect(traffic.current(true)).toBe("internal");
    window.history.replaceState(null, "", "/?as=visitor");
    expect(traffic.current(true)).toBe("visitor");
    window.history.replaceState(null, "", "/");
    expect(traffic.current(true)).toBe("visitor");
  });
});

describe("Best Day Ever Google tag", () => {
  it("uses the production property only on the production deploy", () => {
    const prod = build.tagSnippet("production");
    expect(prod).toContain(build.GA_PRODUCTION_ID);
    expect(prod).not.toContain(build.GA_DEV_ID);
    for (const env of ["preview", "development", undefined]) {
      const snippet = build.tagSnippet(env);
      expect(snippet).toContain(build.GA_DEV_ID);
      expect(snippet).not.toContain(build.GA_PRODUCTION_ID);
    }
  });

  it("labels the visit before config, with the slug and traffic", () => {
    const snippet: string = build.tagSnippet("production");
    expect(snippet.indexOf("gtag('set'")).toBeLessThan(snippet.indexOf("gtag('config'"));
    expect(snippet).toContain('"best-day-ever"');
    expect(snippet).toContain("bdeTraffic.current(true)");
    expect(build.tagSnippet("preview")).toContain("bdeTraffic.current(false)");
  });

  it("puts the slug on config, so the page view carries it", () => {
    // `set` only carries Google's own fields (traffic_type becomes `tt`); a custom
    // parameter such as experiment_slug reaches the page view only through config.
    const inline = /<script>\n([\s\S]*?)<\/script>/.exec(build.tagSnippet("production"))![1];
    const run = (traffic: string) => {
      const calls: unknown[][] = [];
      // The snippet's own gtag is swapped for a recorder; the page's traffic.js for a stub.
      const fn = new Function("bdeTraffic", "gtag", inline.replace(/function gtag\(\) \{[^}]*\}/, ""));
      fn({ current: () => traffic }, (...args: unknown[]) => calls.push(args));
      return calls.find((c) => c[0] === "config")!;
    };
    expect(run("visitor")).toEqual(["config", build.GA_PRODUCTION_ID, { experiment_slug: "best-day-ever" }]);
    expect(run("internal")).toEqual(["config", build.GA_PRODUCTION_ID, { experiment_slug: "best-day-ever", debug_mode: true }]);
  });

  it("has a marker in index.html to replace", () => {
    const html = readFileSync(path.join(landing, "index.html"), "utf8");
    expect(html.split(build.ANALYTICS_PLACEHOLDER)).toHaveLength(2);
  });
});
