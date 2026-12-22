## Context

The approved proposal (round 7) and spec settle the colours. This design
settles **how** `public/super/site.css` and `components/` get there without
breaking Super's rendering. Constraints that shape every decision:

- **Super owns the DOM.** Body H2 sections are flat siblings of
  `.notion-root` with no wrapper (§13: never move a block Super rendered).
- **Bands paint per block.** §4 paints full width with
  `border-image: conic-gradient(X 0 0) fill 0 / / 0 100vmax`, and §5 does
  the same for the case-study card.
- **Colours are scattered.** §1 holds the MVDS brand preset (`--background`,
  `--card`, `--muted`, `--primary-*`, `--accent-rgb`). Five section sets
  (`--close-*` §13, `--rb-*` §14, `--th-*` §16, `--ab-*` §17, `--arc-*` §18)
  carry about 46 of their own values, several hard-coded hex or `rgb()`.
- **Two grounds aren't set in this repo.** The page ground is Super's
  dashboard `--color-bg-default`, and the navbar is
  `--navbar-background-color` (`#102D2F`). §1's `--background` and
  `--secondary` only mirror them (see the comment on line 78).

Skills: `design-advisor` (checklist thinking only, per the schema; no full
report) and `figma-use` for the Figma round.

## Goals / Non-Goals

**Goals:**

- Every band colour comes from one §1 token, so the spec's "Fails until"
  greps pass.
- Body sections alternate 250 / 300 with no block moved.
- Every text colour passes AA on every band and on a card over every band.
  A script checks this, not a person's eye.

**Non-Goals:**

- Type, spacing, hero layout or imagery (`portfolio-header-hero`).
- Chip and pill colours.
- Re-theming MVDS itself. Only this site's brand preset values change.

## User flow / IA

No new pages or navigation. The reading order on every page becomes:

header 100 → hero 200 → body section 250 → 300 → 250 … → Related on 250
→ CTA 200 → footer 100.

A visitor going Home → arc page → case study → Consulting sees the same
five bands in the same order. Only the number of body sections changes.

## Visual design / Figma

| Item | Value |
| --- | --- |
| Primary file URL | https://www.figma.com/design/fioK7S6VLTDrwrpjMHBN8z (`portfolio-band-progression`) |
| Earlier rounds | `01 As-is` (live captures, `0:1`). Proposal rounds `02`–`02.7`; `02.7 Proposed — darker body pair` (`25:2`) is the approved one. |
| As-is frame(s) | Page [`03 As-is — design (L 1024 / S 480)`](https://www.figma.com/design/fioK7S6VLTDrwrpjMHBN8z?node-id=28-2) (`28:2`): `Consulting · L 1024` `28:5`, `Consulting · S 480` `28:45`, `Case study — Voltron · L 1024` `28:83`, `Case study — Voltron · S 480` `28:128`. Reconstructed from `site.css` §1, §4, §13, §14, §16; they match the 01 captures. **Reference, not code:** the navbar `#102D2F` (Super dashboard), and Inter standing in for Fraunces / Roboto. |
| Proposed frame(s) | Page [`04 Proposed — design, round 7 (L 1024 / S 480)`](https://www.figma.com/design/fioK7S6VLTDrwrpjMHBN8z?node-id=28-171) (`28:171`): `Consulting · L 1024` `28:174`, `Consulting · S 480` `28:212`, `Case study — Voltron · L 1024` `28:248`, `Case study — Voltron · S 480` `28:288`. |
| Libraries / version | No library components placed: low-fidelity band frames in Inter. The change is token values; no component changes shape. The "Portfolio — MVDS brand preset" collection in the `portfolio-header-hero` Figma file takes the new values in tasks (decision 1). |
| Code Connect | N/A: a Super site with no Code Connect mappings. |
| Breakpoints | S · 480px / L · 1024px (BHD Content Types). The spec's full-width scenario also checks 1440 and 390 in the live preview. |
| Status | Low fidelity. Awaiting Katy's approval with this design.md. |

## Decisions

> **Apply notes (2026-12-17).** Two decisions changed in the build: see the
> *Applied:* lines under decisions 2 and 3.

1. **One band scale in §1; the MVDS roles point at it.** Add `--band-100`
   `#0B191A`, `--band-200` `#1A3233`, `--band-250` `#203E40`,
   `--band-300` `#264A4D`, plus the text steps `--ink-800` `#99C9CC`,
   `--ink-900` `#B8E3E5`, `--ink-1000` `#D9FDFF` and
   `--card-overlay: rgb(214 230 228 / .06)`. Then remap the MVDS roles:
   - `--background` → 250, and the real page ground follows. Add
     `html:root { --color-bg-default: var(--band-250) }`, which outranks
     Super's `:root`. The page ground is then the first body step, so only
     the 300 sections need painting (decision 5).
   - `--card` and `--muted` → 200. The hero step.
   - `--callout-bg` → `--card-overlay`. A callout inside the body reads as
     a card, not a hero-coloured hole.
   - `--secondary` → 100.
   - `--primary`, `--foreground` and `--ring` → 900, and `--accent-rgb` →
     `184 227 229`.
   - `--muted-foreground` → 800. A solid colour now, not aqua at 75%.
   - `--primary-1…5` move to 200 / 300 / 500 / 800 / 900 so MVDS
     components on the site stay in the family.

   *Why:* every existing rule that reads a role var follows with no
   selector edits. That's the cheapest way to meet the spec's "one named
   set".

2. **Header (Q1): override in CSS and update the dashboard to match.** The
   same goes for the page ground in decision 1.
   - Add `.super-navbar { background: var(--band-100) }` in §3.
   - Point §3's frosted breadcrumb strip at `--band-100` instead of
     `--navbar-background-color`.
   - Separately, set Super's navbar colour to `#0B191A` and its background
     colour to `#203E40`, so the first paint before `site.css` loads doesn't
     flash the old colours. That's a dashboard
     write through the Super MCP `set_colors`, live the moment it saves, so
     tasks hold it for Katy's go-ahead.

   *Why:* the repo stays the source of truth (the check script compares it),
   and the dashboard only prevents a flash.

   *Applied:* the CSS sets `--navbar-background-color`,
   `--navbar-button-background-color`, `--page-bg-color` and
   `--color-bg-default` on `html:root`, which outranks Super's `:root`.
   That gives one rule for the navbar, its frosted breadcrumb and the page
   ground, in place of a separate `.super-navbar` rule. If the preview
   shows Super setting them lower down, add `.super-navbar { background:
   var(--band-100) }` after all.

3. **Heroes: one 200 ground, panels become cards.**
   - `--hero-band` and `--home-hero-bg` follow `--card` (200).
   - §14's `--rb-ground` → 200, and `--rb-panel` → `--card-overlay`. This
     fixes the invisible `#173638`-on-`#143639` panel the audit found.
   - `--hero-bg` (`#2F3636`) is **still used** by §5's case-study card
     (`main.parent-page__index` pages, lines ~820–865). The audit's "unused"
     only held for the captured pages. It retires by pointing at
     `--card-overlay`, so the card reads over the 200 hero.
   - §16's scrim hard-codes `rgb(30 71 75 / …)` (`#1E474B`). It moves to
     `rgb(26 50 51 / …)` (200) through a `--band-200-rgb` token.

   *Applied:* `--hero-bg` points at `--band-200`, not `--card-overlay`.
   In §5 it is the case-study hero band itself, not a card over it, so a 6%
   overlay would have made the hero the page colour.

4. **Closing: the CTA alone on 200 (Q3); footer on 100.**
   - *Changed 2026-12-17 after #782 (Katy: "change to the CTA only").* #782
     shipped Related + CTA as one 200 band.
   - In §13, `--close-band` (Related) → 250, the page ground;
     `--close-page` (CTA) → 200; `--close-ink` → 100; `--close-aqua` → 900;
     `--close-muted` → 800.
   - The CTA's paint no longer reaches up over the gap to Related
     (`--close-seam` removed). The gap shows the page ground, which is
     Related's colour, so it reads as part of Related. No block moves.
   - No rule between closing and footer: the 200 → 100 step is the
     division.

5. **Alternation: a component marks blocks, and CSS paints them.**
   - A new `components/sections.js` exports a `sectionsPass`. `loader.js`
     imports it and runs it on the same passes as `closingPass`, after it.
     The pass walks `.notion-root`'s direct children.
   - Each top-level H2 starts a section. Every block from that H2 up to the
     next H2, or the first block `closing.js` owns, gets
     `data-bhd-band="b"` when its section index is odd.
   - It marks only (an attribute) and never wraps or moves. `loader.js`'s
     MutationObserver re-runs it on Super's client-side navigation, and it
     does nothing on a page without an H2.
   - CSS paints `[data-bhd-band="b"]` with §4's border-image at
     `--band-300`. Even sections need no paint, because the page ground
     (decision 1) is already 250.

6. **Gaps inside a 300 section get covered.** Super spaces blocks with
   margins, so a 300 section painted per block would show 250 stripes
   between its blocks.
   - The border-image outset gets a vertical component equal to half the
     block gap: `fill 0 / / var(--band-gap-half) 100vmax`.
   - Super's real spacing is measured in the preview before the value is
     fixed.
   - Fallback: zero the margins inside marked runs and move the same space
     into `padding-block`. That's still no block moved, but it's a bigger
     diff, so only if the outset leaves seams.
   - *Applied (2026-12-22, task 3.14):* a marked H2 reaches **up only**.
     Super positions its headings, and a positioned block paints after its
     plain siblings' text, so the H2's downward reach drew over the first
     line of the text block under it. The block below reaches up into the
     gap itself, so nothing else changes.

7. **No rules between body sections; the hero step stays rule-free unless
   it vanishes.** Colour now divides sections, so §4's section rules go.
   - Hero 200 to the first body section 250 is a 5 L* step. It reads in the
     04 frames.
   - If the 1440 live preview shows it merging, add one 1px `--band-300`
     rule under the hero. That's a pre-agreed fallback, not a new round.

8. **Section sets become pointers.** Every colour in `--close-*`, `--rb-*`,
   `--th-*`, `--ab-*` and `--arc-*` becomes a `var()` of a §1 token by role:
   - **ground:** a band step
   - **panel, card, hover:** `--card-overlay`, with hover at 10%
   - **ink:** 1000, body `#D6E6E4`, 900 or 800
   - **lines and rules:** 900 at 20%

   About's `--ab-line` / `--ab-rule` keep their role, recoloured. Body
   `#D6E6E4` gets its own token, `--ink-body`. The scale doesn't hold it,
   but the spec names it.

9. **Contrast is a script, not a glance.** Add
   `scripts/super-css/contrast.mjs`.
   - It reads the §1 tokens from `site.css`.
   - It checks every text colour (1000, body, 900, 800) against every
     ground (100, 200, 250, 300) and the 6% card over 250 and 300.
   - It fails below 4.5:1, and `check.mjs` calls it.
   - The spec's lowest pair (muted on a card over 300, about 4.63) is its
     canary.

10. **The MVDS brand preset in Figma follows.** The `portfolio-header-hero`
    file's "Portfolio — MVDS brand preset" collection takes the decision 1
    values, so Figma and CSS agree. It's a Figma write, and part of tasks.
    *Applied:* as a new mode, `Round 7 bands`, so frames bound to `Dark`
    in earlier rounds keep their colours (Katy, 2026-12-17).

## Risks / Trade-offs

- **Seams in 300 sections.** Seams appear if a block's margin is larger
  than the outset (decision 6). *Check:* preview at 1440 / 1024 / 480 / 390
  on Consulting and a long case study before calling it done.
- **Super re-renders.** On client-side navigation, Super may rebuild
  `.notion-root` and drop the marks. *Mitigation:* `loader.js`'s existing
  MutationObserver re-runs the pass. A missed run shows a plain 250 body (still
  passes contrast), not a broken page.
- **Quiet hero step.** 200 → 250 is 5 L* (decision 7 has the fallback).
- **First-paint flash** of the old navbar colour, until the dashboard is
  updated (decision 2).
- **Hard-coded colours outside the sets.** Hex or `rgb()` values may sit
  directly in rules, not in variables (the §16 scrim was one). *Check:*
  tasks grep the whole file for every retired hex and `rgb(` triple, as the
  spec's Fails-until requires.
- **Overriding `--color-bg-default`** also recolours Super UI that reads
  it, such as the search popover and dialogs, to 250. That's intended, but
  worth a look in the preview. If Super sets it inline on an element rather
  than on `:root`, the override fails, and the fallback is
  `body { background: var(--band-250) }`.
