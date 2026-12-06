## Context

Peace Love & Compost (PL&C) is Katy's WordPress blog (Riverbank block theme, IONOS). Everything this change touches lives in WordPress, not in this repo:

- **Header:** the Navigation block uses `wp_navigation` 99 ("Primary"). Its links are Blog, Guides, Projects, Gifts and About, plus an icon search button. Katy shortened the labels on 2026-12-06; they were Planting by Month, Garden Projects and Gift Guides. Since 2026-12-05 the logo is 64px and the menu items are 18px with a 20px gap. With the short labels the current header is one row from 960px up, and with "Tools ▾" added it is one row from 980px up.
- **Footer** (Footer template part):
  - The email signup band.
  - Then three columns: site blurb, Explore, Search. Explore reuses `wp_navigation` 99.
  - Then a bottom bar with © and Privacy Policy.
- **Gift guide** (post 324): the seed-related gifts are the VIVOSUN seedling heat mat (in the ADHD section) and the Seeding Square (in the kids section).
- **Simple Seed Organizer:** the app at simpleseedorganizer.app already runs GA4 (`G-YL355ESTTX`) through `gtag('config')`. GA4 reads `utm_*` parameters on page views by itself.

## Goals / Non-Goals

**Goals:**

- A "Tools" header menu with one link, Simple Seed Organizer. It must be easy to add more tools later.
- A footer call to action for Simple Seed on every page. It ranks below the email signup.
- One mention of Simple Seed in the gift guide, next to a seed gift, with an "I built this" line.
- Every link tagged by spot, and countable in Simple Seed's existing GA4 with no app change.
- Up to two seed-organizing articles. They're drafted for Katy and published only on her OK.

**Non-Goals:**

- A Tools landing page. The menu parent is not a link until a second tool exists.
- Any Simple Seed code or analytics change.
- Pop-ups, banners inside posts, or ads for the app.

## User flow / IA

1. **Header, desktop:** "Tools ▾" sits between Gifts and About. Hovering or clicking it opens a one-item menu, "Simple Seed Organizer". Clicking that opens simpleseedorganizer.app with `utm_campaign=header`.
2. **Header, phone:** the menu overlay lists "Tools" with a chevron. Tapping the chevron shows "Simple Seed Organizer" underneath, indented from "Tools" (WordPress's default collapsed overlay submenu).
3. **Footer, any page:**
   - The signup band comes first.
   - The columns are blurb, Explore, **Tools**, Search.
   - The Tools column has a label, one line and an outline "Try Simple Seed" button (`utm_campaign=footer`).
   - On phones the columns stack in that order.
4. **Gift guide:** in the ADHD section, right after the VIVOSUN heat mat, a short entry for Simple Seed Organizer with an "I made this" line (`utm_campaign=gift-guide`).
5. **Articles:** each Simple Seed mention links with `utm_campaign=<article-slug>` and says Katy built it.

## Visual design / Figma

PL&C is not a hub surface, so the proposed frames use PL&C's own theme and styles, not MVDS. Each frame was rendered from the live site (logged out, 2026-12-06) with the proposed blocks added, so the mock matches what will ship.

| Item               | Value |
| ------------------ | ----- |
| Primary file URL   | https://www.figma.com/design/m62hKkECghZbu0RQtQ9VmD (the PL&C design file). Current round: page `10.2 Proposed — Tools menu item` (node `20:2`). Earlier rounds: page `10.1 Proposed — Gardening Tools, short menu labels` (`19:2`) and page `10 Proposed — Gardening Tools header + footer` (`17:2`), both with the longer "Gardening Tools" label |
| As-is frame(s)     | On page 10.2, captured live with the short labels: `As-is · 1440 · header + footer` (`20:8`), `As-is · 1024 · header` (`20:12`), `As-is · 390 · page` (`20:16`), `As-is · 390 · menu` (`20:18`) |
| Proposed frame(s)  | On page 10.2: `Proposed · 1440 · menu open` (`20:10`), `Proposed · 1024 · header` (`20:14`), `Proposed · 390 · page` (`20:20`), `Proposed · 390 · menu` (`20:22`), `Proposed · 390 · menu, Tools tapped` (`20:24`) |
| Libraries / version| Riverbank theme with PL&C global styles (id 52: Fraunces and Figtree, wide size 1280px) plus PL&C Additional CSS. Not MVDS: this is not a hub surface |
| Code Connect       | N/A: WordPress blocks, no component code in this repo |
| Breakpoints        | Rendered at 390 (phone), 1024 (L) and 1440. With "Tools" added the header stays one row from 980px up, including 1024; it wraps to two rows at 960px and below |
| Status             | Round 10.2, approved by Katy 2026-12-06 and live; the live captures sit in the LIVE column on page 10.2 (`21:4`–`21:14`) |
| Board (proposal round) | https://www.figma.com/board/o87CxIDy6cQ0mwl4NB3cRK. Page `02.1 Proposed — tools section` (node `3:137`), anchor section `4:94` ("Peace Love & Compost"). Follows the FigJam conventions in `rules/figma.mdc`. Breakpoints: N/A, a FigJam canvas is not a responsive screen. Code Connect: N/A, no code surface. Page `02 Proposed — parked (app to blog, superseded)` (`0:1`) keeps the first direction |

## Decisions

1. **The header item is a Navigation Submenu block in `wp_navigation` 99, placed before About.**
   - The parent "Tools" has no URL. There's no tools page yet, and a link to nowhere is worse than a toggle.
   - The single child is "Simple Seed Organizer".
   - A second tool later is one more child link. No layout change is needed.
2. **The desktop dropdown matches the black header:** black background, white text, a 1px `#ffffff33` border, 10px/20px item padding, at least 240px wide. This goes in Additional CSS scoped to `min-width: 600px`, using the stronger-selector pattern already used there.
3. **Phone overlay submenu:** it keeps WordPress's collapsed-with-chevron behaviour. Additional CSS left-aligns the child (submenu container padding `4px 0 0 0`) and sets it at 20px. Its label starts at 68px, 44px in from "Tools" at 24px; this was measured on the approved frame and again live. Out of the box it renders centred and smaller, which looks broken.
4. **The footer call to action is a fourth column, not a second band.**
   - A second full-width band would compete with the email signup. A column reads as a quieter, secondary ask.
   - Column widths:
     - Blurb: 40% (unchanged).
     - Explore: 25% (unchanged).
     - Tools: 25% (new).
     - Search: the rest.
   - Copy: label "TOOLS". Line: "Simple Seed Organizer keeps your seed stash and a use-first list on your phone. I made it." Button: "Try Simple Seed".
   - The button is an outline (1px white border, transparent fill) so it ranks below the solid white Subscribe button.
5. **The footer's Explore column gets its own menu**, a new `wp_navigation` "Footer" with the same five links (Blog, Guides, Projects, Gifts, About). Otherwise the Tools submenu would show up in Explore too, repeating the column next to it. Trade-off: two menus to keep in sync. The site README will say so.
6. **The gift guide gets one mention, not two.**
   - It goes in the ADHD section after the VIVOSUN heat mat. That's where seed starting and "set it once and stop checking" already live, which is Simple Seed's pitch.
   - The entry is formatted like the other gifts:
     - A heading: "Simple Seed Organizer (I made this)".
     - Two sentences on what it does.
     - The current price, as the app shows it on the day of writing.
     - A note that it's Katy's own app, not an affiliate link.
   - The guide's affiliate disclosure stays as it is.
7. **Tracking uses GA4 as it is today.** The tag is `utm_source=plc&utm_medium=referral&utm_campaign=<spot>`. GA4 records source, medium and campaign from the landing URL, so nothing changes in the app. Before launch, a tagged test visit from each spot has to show up in GA4 Realtime. GA4 DebugView needs `debug_mode` on the event itself, not in `set`.
8. **The articles follow the planting-guide bar.**
   - Facts are sourced, and Yoast SEO is 85 or higher.
   - The cover is painted in the month-thumbnail style.
   - Each stays a WordPress draft until Katy approves it.
   - The comparison covers boxes and binders, spreadsheets and apps, with each app's real price. Competitors are researched when it's drafted, not guessed.
   - The viability article answers "how long do seeds last" from extension sources before any app mention.
9. **Rollback:** the header and footer template parts and both navigation menus keep WordPress revisions. Additional CSS rules are marked with a `/* Gardening Tools */` comment so they can be removed cleanly.

## Risks / Trade-offs

- **Header width:** "Tools ▾" keeps the header on one row from 980px up (measured 12-06 in 20px steps). The longer "Gardening Tools ▾" needed about 1080px, which is why the label is "Tools". At 960px and below the header wraps to two rows, as it did before the labels were shortened.
- **The phone submenu needs a tap.** Simple Seed is one tap deeper on phones than other links. The footer column is the always-visible path on phones.
- **Two menus:** a link added to "Primary" won't appear in the footer's Explore column unless it's added there too.
- **Reader trust:** promoting your own app on a content site can read as an ad. Every mention says plainly that Katy made it, the comparison names competitors' prices, and there are no pop-ups.
- **Small numbers:** PL&C traffic is modest, so signups by spot may take weeks to mean anything. The readout compares against the June ad test (40 clicks, 2 signups) and doesn't call a winner early.
