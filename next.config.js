const path = require("path");

// What pdf.js reads from disk at runtime to draw a page (lib/pdf-render.ts):
// standard fonts, WebAssembly decoders (JBIG2 and JPEG 2000, common in scans)
// and colour profiles. Every route that draws pages needs them; without them a
// scan's images are left out of the page rather than failing it.
const pdfjsRuntime = ['standard_fonts', 'wasm', 'iccs'].map(
  (folder) => `node_modules/.pnpm/pdfjs-dist@*/node_modules/pdfjs-dist/${folder}/**`,
);

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Prevent Next from treating ~/package-lock.json as the monorepo root (breaks dev module resolution).
  outputFileTracingRoot: path.join(__dirname),
  // sharp is a native module — keep it external so its .so binaries are traced
  // into the serverless bundle (Etsy Listing Kit image generator). Without this
  // the linux-x64 libvips fails to load on Vercel.
  // pdf.js and its native canvas draw preview pages on the server
  // (lib/pdf-render.ts); kept external so their worker, fonts and .node binary
  // are loaded from node_modules at runtime rather than bundled.
  // tesseract's engine reads scanned pages (lib/pdf-ocr.ts); external, as it is
  // one large generated file there is nothing to gain from bundling.
  serverExternalPackages: ['sharp', 'pdfjs-dist', '@napi-rs/canvas', 'tesseract.js-core'],
  // File tracing misses libvips (loaded at the binary level via rpath, never
  // require()d), so force ONLY the libvips store dir into the Etsy Listing Kit
  // bundles. Deliberately narrow: including the sharp/sharp-linux-x64 store
  // dirs too makes the deploy packager materialize their internal symlinks
  // twice (real dir + symlink -> EEXIST). sharp-linux-x64 itself is already
  // traced via require(); only the .so payload is missing.
  outputFileTracingIncludes: {
    // The change pages read this by a path built at runtime, so tracing cannot
    // follow it. Without it the deployed runtime has no history at all and the
    // pages render every date as a dash (change-history-manifest).
    '/changes/**': ['data/change-history.json'],
    // The edit-mode Links panel reads each Ads run's campaign ID by a runtime
    // path (lib/property-links.ts readAdsRuns, experiment-property-links).
    '/experiments/**': ['experiments/*/ads/*.json'],
    // AI suggestions read the tag vocabulary by a runtime path (lib/pdf-taxonomy.ts).
    // pdf.js's standard fonts are read by a runtime path (lib/pdf-render.ts).
    // (Its worker is imported by name there, so tracing finds that by itself.)
    // The pnpm store path, not node_modules/pdfjs-dist/…: that is a symlink,
    // and including through it makes the deploy packager materialise the
    // folder twice (the same EEXIST as sharp, above) — Vercel then fails at
    // build-container-init with "Unexpected error" (#636).
    '/api/pdf-documents/**': ['config/pdf-metadata-viewer/tag-vocabulary.md', ...pdfjsRuntime],
    // The folder sync draws pages too (lib/pdf-page-store.ts), and reads scanned
    // ones with tesseract's English data (lib/pdf-ocr.ts).
    '/api/pdf-drive/**': [...pdfjsRuntime, 'assets/ocr/**'],
    '/etsy-listing-kit/**': [
      'node_modules/.pnpm/@img+sharp-libvips-linux-x64@*/node_modules/@img/sharp-libvips-linux-x64/**',
      // Bundled fonts — serverless has none; without these, SVG text renders
      // as tofu boxes (see assets/fonts/fonts.conf).
      'assets/fonts/**',
      // Real hoop photo templates (exported from Katy's W&H Figma file).
      'assets/mockups/**',
    ],
  },
  reactStrictMode: true,
  allowedDevOrigins: [
    '*.riker.replit.dev',
    '*.replit.dev',
    '*.repl.co',
    '*.replit.app',
    'localhost',
    '127.0.0.1',
  ],
  async redirects() {
    return [
      {
        // /workflow removed 2026-07 (remove-workflow-page); method narrative lives in Notion
        source: '/workflow',
        destination: '/',
        permanent: true,
      },
    ];
  },
  async headers() {
    // Base CSP for the whole hub.
    const baseCsp = {
      'default-src': ["'self'"],
      'script-src': ["'self'", "'unsafe-inline'", "'unsafe-eval'", 'https://www.googletagmanager.com'], // unsafe-eval required by Mermaid
      'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      'font-src': ["'self'", 'https://fonts.gstatic.com'],
      'img-src': ["'self'", 'data:', 'blob:', 'https://www.google-analytics.com', 'https://analytics.google.com', 'https://www.googletagmanager.com', 'https://*.supabase.co', 'https://i.ebayimg.com'], // i.ebayimg.com: Estate Sale Planner sold-listing photos; *.supabase.co: Etsy Listing Kit signed download images; analytics.google.com: GA4 pixel fallback for the same beacon

      // analytics.google.com: GA4's current /g/collect beacon host — the tag
      // migrated off www.google-analytics.com and hits were silently dropped
      // (live console CSP reports, 2026-08-17).
      'connect-src': ["'self'", 'https://www.google-analytics.com', 'https://region1.google-analytics.com', 'https://analytics.google.com', 'https://www.googletagmanager.com'],
      'frame-ancestors': ["'none'"],
    };

    // pdf-metadata-viewer only. The Google Picker is how a folder gets chosen,
    // and it needs its loader script, an iframe from docs.google.com, and calls
    // to the Drive API. (It was once also the only way to establish a
    // `drive.file` grant over existing files; full `drive` removed that
    // constraint but not the CSP requirement.) Scoped to these
    // pages rather than widened hub-wide, so one feature's requirement does not
    // become everyone's attack surface.
    const pickerCsp = {
      ...baseCsp,
      'script-src': [...baseCsp['script-src'], 'https://apis.google.com'],
      'connect-src': [...baseCsp['connect-src'], 'https://www.googleapis.com', 'https://content.googleapis.com'],
      'frame-src': ["'self'", 'https://docs.google.com', 'https://drive.google.com'],
      'img-src': [...baseCsp['img-src'], 'https://*.googleusercontent.com', 'https://drive-thirdparty.googleusercontent.com'],
    };

    const render = (csp) =>
      Object.entries(csp)
        .map(([directive, values]) => `${directive} ${values.join(' ')}`)
        .join('; ');

    const securityHeaders = (csp) => [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      { key: 'Content-Security-Policy', value: render(csp) },
    ];

    return [
      // The Super library (public/super/*) is loaded by beckharrisdesign.com,
      // a different origin. A classic <script> and a <link rel=stylesheet>
      // do not care, but components.js is an ES module: the module request,
      // its dynamic import()s and its fetch() of component CSS are all CORS
      // requests, and the browser blocks them without this header. Public,
      // read-only static files with no cookies involved, so `*` is the honest
      // value — Super's preview domains need it as much as the live site.
      {
        source: '/super/:path*',
        headers: [{ key: 'Access-Control-Allow-Origin', value: '*' }],
      },

      // The Picker pages. X-Frame-Options is omitted here rather than set to
      // DENY: it is a legacy header with no frame-src equivalent, and
      // frame-ancestors 'none' in the CSP already denies being framed.
      { source: '/pdf-metadata-viewer', headers: securityHeaders(pickerCsp) },
      { source: '/pdf-metadata-viewer/:path*', headers: securityHeaders(pickerCsp) },

      // The document API. The detail page frames a document's bytes from
      // /api/pdf-documents/id/:id/content, so these responses may be framed by
      // this origin — and only this one. JSON responses being same-origin
      // frameable exposes nothing the session could not already read.
      {
        source: '/api/pdf-documents/:path*',
        headers: securityHeaders({ ...baseCsp, 'frame-ancestors': ["'self'"] }),
      },

      // Everything else keeps the original policy. The negative lookahead stops
      // two CSP headers landing on one response — browsers enforce the
      // intersection of multiple policies, which would silently re-block the
      // Picker.
      {
        source: '/((?!pdf-metadata-viewer|api/pdf-documents).*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              // Google Ads conversion tracking does NOT go through googletagmanager.com —
              // gtag loads a second script from googleadservices.com, then beacons to
              // google.com/ccm, google.com/rmkt, googleads.g.doubleclick.net (as a
              // *script*, not just a pixel) and ad.doubleclick.net. Omitting any of
              // these silently drops Ads conversions: the tag fires, CSP blocks the
              // beacon, and Google Ads records nothing. Verified against live console
              // CSP reports — do not trim this list without re-checking the console.
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://www.googleadservices.com https://*.doubleclick.net", // unsafe-eval required by Mermaid
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "font-src 'self' https://fonts.gstatic.com",
              "img-src 'self' data: blob: https://i.ebayimg.com https://www.google-analytics.com https://analytics.google.com https://www.googletagmanager.com https://www.google.com https://www.googleadservices.com https://*.doubleclick.net https://*.supabase.co https://i.etsystatic.com", // *.supabase.co: Etsy Listing Kit signed download images; i.etsystatic.com: listing-evaluation photo evidence (elk-listing-evaluation); analytics.google.com: GA4 pixel fallback
              // analytics.google.com: GA4's current /g/collect beacon host — see baseCsp note.
              "connect-src 'self' https://www.google-analytics.com https://region1.google-analytics.com https://analytics.google.com https://www.googletagmanager.com https://www.google.com https://www.googleadservices.com https://*.doubleclick.net",
              "frame-ancestors 'none'",
            ].join('; '),
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
