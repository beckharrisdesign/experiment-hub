/**
 * Peace Love & Compost's plugin (instrument-level-one 3.9–3.11): the slug and
 * event it sends are the ones the hub's collector reads from its list, and
 * the labels go through Site Kit's own config.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import events from "../../sites/peaceloveandcompost/plc-site-fixes/analytics-events.json";

const plugin = readFileSync(
  path.resolve(__dirname, "../../sites/peaceloveandcompost/plc-site-fixes/plc-site-fixes.php"),
  "utf8",
);
const constant = (name: string) => new RegExp(`const ${name}\\s*=\\s*'([^']+)'`).exec(plugin)?.[1];

describe("Peace Love & Compost event list", () => {
  it("matches the slug and event the plugin sends", () => {
    expect(events.slug).toBe("peace-love-and-compost");
    expect(constant("PLC_EXPERIMENT_SLUG")).toBe(events.slug);
    expect(events.events).toEqual([constant("PLC_SIMPLE_SEED_EVENT")]);
  });

  it("fires the click event only through that constant, with a link_area", () => {
    expect(plugin).toContain("wp_json_encode( PLC_SIMPLE_SEED_EVENT )");
    expect(plugin).toMatch(/gtag\('event', eventName,/);
    for (const area of ["tools_menu", "closing_cta", "other"]) expect(plugin).toContain(`'${area}'`);
  });
});

describe("Peace Love & Compost traffic label", () => {
  it("labels through Site Kit's config, internal when signed in", () => {
    expect(plugin).toContain("'googlesitekit_gtag_opt'");
    expect(plugin).toMatch(/is_user_logged_in\(\) \? 'internal' : 'visitor'/);
  });

  it("falls back to gtag('set') only when Site Kit never ran the filter", () => {
    expect(plugin).toContain("did_filter( 'googlesitekit_gtag_opt' )");
    expect(plugin).toContain("gtag('set', %s)");
  });
});
