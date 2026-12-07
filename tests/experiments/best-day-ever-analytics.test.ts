/**
 * Best Day Ever's waitlist page: its events come only from its own list
 * (instrument-level-one 3.1), and since bde-dither-on-hub (3.4) they go
 * through the hub's tag instead of the page's own.
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import events from "../../experiments/best-day-ever/landing/analytics-events.json";

const require = createRequire(import.meta.url);
const landing = path.resolve(__dirname, "../../experiments/best-day-ever/landing");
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

describe("Best Day Ever on the hub's tag", () => {
  it("loads the hub's tag for its experiment, and no Google tag of its own", () => {
    const snippet: string = build.tagSnippet();
    expect(snippet).toBe(
      '<script src="/_hub/tag.js" data-experiment="best-day-ever" data-surface="landing" data-name="Best Day Ever" defer></script>',
    );
    expect(snippet).not.toContain("googletagmanager");
  });

  it("sends its events through bhdTrack, queuing them until the tag loads", () => {
    const script = readFileSync(path.join(landing, "script.js"), "utf8");
    const track = new Function("window", `${/function track[\s\S]*?\n}/.exec(script)![0]}; return track;`);
    const sent: unknown[][] = [];
    const before: { bhdq?: unknown[]; bhdTrack?: (...a: unknown[]) => void } = {};
    track(before)("bde_waitlist_form_started", {});
    expect(before.bhdq).toEqual([["bde_waitlist_form_started", {}]]);

    const after = { bhdTrack: (...a: unknown[]) => sent.push(a) };
    track(after)("bde_waitlist_joined", {});
    expect(sent).toEqual([["bde_waitlist_joined", {}]]);
    expect(script).not.toMatch(/\bgtag\(/);
  });

  it("has a marker in index.html to replace", () => {
    const html = readFileSync(path.join(landing, "index.html"), "utf8");
    expect(html.split(build.ANALYTICS_PLACEHOLDER)).toHaveLength(2);
  });
});
