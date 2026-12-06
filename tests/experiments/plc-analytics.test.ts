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

describe("Peace Love & Compost click script", () => {
  // The wp_footer script, with its two PHP echoes filled in.
  const script = /<script>\n([\s\S]*?)<\/script>/
    .exec(plugin.slice(plugin.indexOf("plc_simple_seed_click: a click")))![1]
    .replace("<?php echo wp_json_encode( $params ); ?>", '{"traffic_type":"visitor"}')
    .replace("<?php echo wp_json_encode( PLC_SIMPLE_SEED_EVENT ); ?>", '"plc_simple_seed_click"');
  const sent: Array<Record<string, unknown>> = [];
  window.gtag = (_cmd: unknown, _name: unknown, params: unknown) => sent.push(params as Record<string, unknown>);
  new Function(script)();

  const click = (html: string): Array<Record<string, unknown>> => {
    document.body.innerHTML = html;
    const a = document.querySelector("a")!;
    a.addEventListener("click", (e) => e.preventDefault());
    sent.length = 0;
    a.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    return [...sent];
  };

  it("counts only links whose host is the app", () => {
    expect(click('<a href="https://simpleseedorganizer.app/">x</a>')).toHaveLength(1);
    expect(click('<a href="https://www.simpleseedorganizer.app/">x</a>')).toHaveLength(1);
    expect(click('<a href="https://simpleseedorganizer.app.example.com/">x</a>')).toHaveLength(0);
    expect(click('<a href="https://example.com/?next=simpleseedorganizer.app">x</a>')).toHaveLength(0);
  });

  it("lets utm_campaign decide before the link's surroundings", () => {
    const footer = "https://simpleseedorganizer.app/?utm_campaign=footer";
    expect(click(`<nav><a href="${footer}">x</a></nav>`)[0].link_area).toBe("closing_cta");
    expect(click('<footer><a href="https://simpleseedorganizer.app/?utm_campaign=header">x</a></footer>')[0].link_area).toBe("tools_menu");
    expect(click('<nav><a href="https://simpleseedorganizer.app/">x</a></nav>')[0].link_area).toBe("tools_menu");
    expect(click('<footer><a href="https://simpleseedorganizer.app/">x</a></footer>')[0].link_area).toBe("closing_cta");
    expect(click('<p><a href="https://simpleseedorganizer.app/">x</a></p>')[0].link_area).toBe("other");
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
