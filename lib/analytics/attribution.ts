/**
 * Ad attribution for this visit, shared by the experiments that run ads
 * (Etsy Listing Kit, Landing Zone). Each passes its own sessionStorage key.
 *
 * Tags in the current URL win and are remembered for the tab, so they survive
 * a cancelled checkout, a reload, or a link that drops the query string.
 * Without tags in the URL, the remembered ones are used, with the path the
 * visitor first landed on. Blocked storage degrades to URL-only.
 */
export function attributionFromLocation(storageKey: string): Record<string, string | undefined> {
  if (typeof window === "undefined") return {};
  const q = new URLSearchParams(window.location.search);
  const fromUrl: Record<string, string | undefined> = {};
  for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
    const v = q.get(k);
    if (v) fromUrl[k] = v;
  }
  const clickId = q.get("gclid") || q.get("fbclid");
  if (clickId) fromUrl.click_id = clickId;

  if (Object.keys(fromUrl).length > 0) {
    const tagged = { ...fromUrl, landing_path: window.location.pathname };
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify(tagged));
    } catch {
      /* storage blocked */
    }
    return tagged;
  }

  try {
    const stored = window.sessionStorage.getItem(storageKey);
    if (stored) return JSON.parse(stored) as Record<string, string | undefined>;
  } catch {
    /* storage blocked or unreadable */
  }

  return { landing_path: window.location.pathname };
}
