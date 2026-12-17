# Band colours audit — 2026-12-17

For OpenSpec change [`portfolio-band-progression`](../../../../openspec/changes/portfolio-band-progression/proposal.md).

**How captured:** Super MCP `preview_site`, `source: live`, 1440px, full page —
the published pages as visitors see them. (This session's network blocks
beckharrisdesign.com directly; Super renders it on its side.)
**How measured:** pixel colour at x=8px down each capture, runs ≥12px kept.
L* = CIELAB lightness.

| Page | Captured | Bands, top → bottom (hex · L*) |
|---|---|---|
| Home | [`as-is/home-1440.png`](as-is/home-1440.png) | navbar #102D2F 16.5 · hero #1E474B 27.5 · page #143639 20.4 · footer #112829 14.4 |
| Consulting | [`as-is/consulting-1440.png`](as-is/consulting-1440.png) | navbar 16.5 · hero #1E474B 27.5 · page 20.4 · footer 14.4 |
| About | [`as-is/about-1440.png`](as-is/about-1440.png) | navbar 16.5 · hero #1E474B 27.5 · page 20.4 · footer 14.4 |
| Arc — Leadership | [`as-is/arc-leadership-1440.png`](as-is/arc-leadership-1440.png) | navbar 16.5 · **hero #112829 14.4 (darker than navbar)** · page 20.4 · footer 14.4 |
| Case study — Voltron | [`as-is/case-study-voltron-1440.png`](as-is/case-study-voltron-1440.png) | navbar 16.5 · hero #112829 14.4 · panel #173638 20.5 · page 20.4 · **Related #204243 25.6** · page 20.4 (72px gap) · CTA #163031 17.9 · footer 14.4 |

## What's out of whack

1. **Two hero systems that go opposite ways.** Top pages lift from header to a
   light hero (16.5 → 27.5). Arc pages and case studies *drop* to a hero darker
   than the header (16.5 → 14.4).
2. **The navbar is a near-miss of brand.** Super's #102D2F sits 2 L* off brand
   green #112829, which the footer and dark heroes use. Header and footer almost
   match, and don't.
3. **Invisible steps.** Case-study panel #173638 is 0.1 L* from page #143639:
   a separate hex nobody can see.
4. **Closing bands zigzag.** Page 20.4 → Related 25.6 (up) → 72px of page
   20.4 → CTA 17.9 (down) → footer 14.4.
5. **Two aquas.** `--accent-rgb` / `--primary` are #ADDFE3; the closing,
   arcs, top heroes and About use #A3DADF (the brand's pale variant).
6. **Hex sprawl in `public/super/site.css`.** ~13 background greens across
   section-scoped variable sets (`--close-*`, `--rb-*`, `--th-*`, `--ab-*`,
   `--arc-*`), plus a grey #2F3636 (`--hero-bg`, sat 0.07) defined but unused
   on these pages.

Figma: [`portfolio-band-progression`](https://www.figma.com/design/fioK7S6VLTDrwrpjMHBN8z) page `01 As-is` (`0:1`).
