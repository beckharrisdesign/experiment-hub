/**
 * The hub's Content-Security-Policy and security headers, in one place.
 *
 * Two readers: `next.config.js` sends them on every hub page, and
 * `middleware.ts` sends them, with each site's additions, on the static sites
 * the hub serves (bde-dither-on-hub D4). CommonJS so `next.config.js` can
 * require it.
 */

/** The policy for every hub page except the Picker pages and the document API. */
const HUB_CSP = {
  'default-src': ["'self'"],
  // Google Ads conversion tracking does NOT go through googletagmanager.com —
  // gtag loads a second script from googleadservices.com, then beacons to
  // google.com/ccm, google.com/rmkt, googleads.g.doubleclick.net (as a
  // *script*, not just a pixel) and ad.doubleclick.net. Omitting any of
  // these silently drops Ads conversions: the tag fires, CSP blocks the
  // beacon, and Google Ads records nothing. Verified against live console
  // CSP reports — do not trim this list without re-checking the console.
  // unsafe-eval required by Mermaid.
  'script-src': [
    "'self'",
    "'unsafe-inline'",
    "'unsafe-eval'",
    'https://www.googletagmanager.com',
    'https://www.googleadservices.com',
    'https://*.doubleclick.net',
  ],
  'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
  'font-src': ["'self'", 'https://fonts.gstatic.com'],
  // *.supabase.co: Etsy Listing Kit signed download images; i.etsystatic.com:
  // listing-evaluation photo evidence (elk-listing-evaluation);
  // analytics.google.com: GA4 pixel fallback.
  'img-src': [
    "'self'",
    'data:',
    'blob:',
    'https://i.ebayimg.com',
    'https://www.google-analytics.com',
    'https://analytics.google.com',
    'https://www.googletagmanager.com',
    'https://www.google.com',
    'https://www.googleadservices.com',
    'https://*.doubleclick.net',
    'https://*.supabase.co',
    'https://i.etsystatic.com',
  ],
  // analytics.google.com: GA4's current /g/collect beacon host — the tag
  // migrated off www.google-analytics.com and hits were silently dropped
  // (live console CSP reports, 2026-08-17).
  'connect-src': [
    "'self'",
    'https://www.google-analytics.com',
    'https://region1.google-analytics.com',
    'https://analytics.google.com',
    'https://www.googletagmanager.com',
    'https://www.google.com',
    'https://www.googleadservices.com',
    'https://*.doubleclick.net',
  ],
  'frame-ancestors': ["'none'"],
};

/** `{directive: [values]}` → the header value. */
function renderCsp(csp) {
  return Object.entries(csp)
    .map(([directive, values]) => `${directive} ${values.join(' ')}`)
    .join('; ');
}

/** A policy with sources added to some directives, the rest unchanged. */
function extendCsp(csp, additions) {
  const out = { ...csp };
  for (const [directive, values] of Object.entries(additions)) {
    out[directive] = [...(csp[directive] || []), ...values];
  }
  return out;
}

/** The headers every hub page sends besides its CSP. */
const SECURITY_HEADERS = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

module.exports = { HUB_CSP, renderCsp, extendCsp, SECURITY_HEADERS };
