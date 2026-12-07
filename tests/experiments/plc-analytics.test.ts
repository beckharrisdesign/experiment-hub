/**
 * Peace Love & Compost's plugin (instrument-level-one 3.9–3.11): the slug and
 * event it sends are the ones the hub's collector reads from its list, and
 * the labels go through Site Kit's own config.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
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

  it("lists the Ads conversion the plugin sends", () => {
    expect(events.gatedConversions).toEqual([constant("PLC_ADS_CONVERSION")]);
    expect(constant("PLC_ADS_CONVERSION")?.startsWith(`${constant("PLC_ADS_ID")}/`)).toBe(true);
  });

  it("fires the click event only through that constant, with a link_area", () => {
    expect(plugin).toContain("wp_json_encode( PLC_SIMPLE_SEED_EVENT )");
    expect(plugin).toMatch(/gtag\('event', eventName,/);
    for (const area of ["tools_menu", "closing_cta", "other"]) expect(plugin).toContain(`'${area}'`);
  });
});

type Call = { cmd: unknown; name: unknown; params: Record<string, unknown> };

// The wp_footer script, with its three PHP echoes filled in for one traffic type.
function loadScript(trafficType: "visitor" | "internal") {
  const script = /<script>\n([\s\S]*?)<\/script>/
    .exec(plugin.slice(plugin.indexOf("plc_simple_seed_click: a click")))![1]
    .replace("<?php echo wp_json_encode( $params ); ?>", JSON.stringify({ traffic_type: trafficType }))
    .replace("<?php echo wp_json_encode( PLC_SIMPLE_SEED_EVENT ); ?>", JSON.stringify(constant("PLC_SIMPLE_SEED_EVENT")))
    .replace(
      "<?php echo wp_json_encode( array( 'id' => PLC_ADS_ID, 'sendTo' => PLC_ADS_CONVERSION ) ); ?>",
      JSON.stringify({ id: constant("PLC_ADS_ID"), sendTo: constant("PLC_ADS_CONVERSION") }),
    );
  const calls: Call[] = [];
  window.gtag = (cmd: unknown, name: unknown, params?: unknown) =>
    calls.push({ cmd, name, params: (params ?? {}) as Record<string, unknown> });
  // Keep the click listener the script adds, so a later load can remove it.
  const added: EventListener[] = [];
  const original = document.addEventListener.bind(document);
  document.addEventListener = ((type: string, fn: EventListener) => {
    added.push(fn);
    original(type, fn);
  }) as typeof document.addEventListener;
  new Function(script)();
  document.addEventListener = original;
  const unload = () => added.forEach((fn) => document.removeEventListener("click", fn));
  return { calls, unload };
}

const clickIn = (calls: Call[], html: string): Call[] => {
  document.body.innerHTML = html;
  const a = document.querySelector("a")!;
  a.addEventListener("click", (e) => e.preventDefault());
  calls.length = 0;
  a.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  return [...calls];
};

describe("Peace Love & Compost click script", () => {
  let loaded: ReturnType<typeof loadScript>;
  beforeAll(() => {
    loaded = loadScript("visitor");
  });
  afterAll(() => loaded.unload());
  const click = (html: string) =>
    clickIn(loaded.calls, html)
      .filter((c) => c.name === constant("PLC_SIMPLE_SEED_EVENT"))
      .map((c) => c.params);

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

describe("Peace Love & Compost Ads conversion", () => {
  const app = '<p><a href="https://simpleseedorganizer.app/">x</a></p>';

  it("loads the Ads tag and sends the conversion on a visitor's click", () => {
    const { calls, unload } = loadScript("visitor");
    expect(calls).toEqual([{ cmd: "config", name: constant("PLC_ADS_ID"), params: {} }]);
    const sent = clickIn(calls, app);
    unload();
    expect(sent.map((c) => c.name)).toEqual([constant("PLC_SIMPLE_SEED_EVENT"), "conversion"]);
    expect(sent[1].params.send_to).toBe(constant("PLC_ADS_CONVERSION"));
  });

  it("sends nothing to Ads for Katy's own visits", () => {
    const { calls, unload } = loadScript("internal");
    expect(calls).toEqual([]);
    const sent = clickIn(calls, app);
    unload();
    expect(sent.map((c) => c.name)).toEqual([constant("PLC_SIMPLE_SEED_EVENT")]);
    expect(sent[0].params.debug_mode).toBe(true);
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
