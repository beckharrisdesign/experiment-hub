// Who sent an event (instrument-level-one, design D3), the hub's order in
// lib/analytics/traffic.ts: dev off production, then `?as=`, then a stored
// choice, then visitor. The hub's cookie can't reach a vercel.app host, so a
// `?as=` choice is kept in localStorage: `?as=me` marks this browser as Katy's
// until `?as=visitor`. Label, don't block: nothing here stops an event.
(function (root) {
  var STORE_KEY = "bhd_traffic_as";

  function asSwitch(search) {
    var match = /[?&]as=([^&#]*)/.exec(search || "");
    var value = null;
    try {
      value = match ? decodeURIComponent(match[1]) : null;
    } catch (e) {
      // A malformed escape (`?as=%`) is no choice at all, never a stopped tag.
    }
    return value === "visitor" || value === "me" ? value : null;
  }

  /** Pure: the class for these inputs. */
  function classify(isProduction, search, stored) {
    if (!isProduction) return "dev";
    var chosen = asSwitch(search) || (stored === "visitor" || stored === "me" ? stored : null);
    return chosen === "me" ? "internal" : "visitor";
  }

  /** This browser's class. Remembers a `?as=` switch. */
  function current(isProduction) {
    var search = (root.location && root.location.search) || "";
    var stored = null;
    try {
      var chosen = asSwitch(search);
      if (chosen) root.localStorage.setItem(STORE_KEY, chosen);
      stored = root.localStorage.getItem(STORE_KEY);
    } catch (e) {
      // Storage blocked: the URL still decides.
    }
    return classify(isProduction, search, stored);
  }

  var api = { STORE_KEY: STORE_KEY, asSwitch: asSwitch, classify: classify, current: current };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.bdeTraffic = api;
})(typeof window !== "undefined" ? window : globalThis);
