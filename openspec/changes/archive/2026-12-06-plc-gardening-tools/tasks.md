## 1. User outcomes (from spec scenarios)

Each box is checked only after it is confirmed on the live site, logged out.

- [x] 1.1 Desktop readers open Tools from the header: at 980px and wider, hovering or clicking "Tools" opens a menu with one link, "Simple Seed Organizer", and the header stays on one row
- [x] 1.2 Phone readers find Tools in the menu: at 390px, the header menu lists "Tools" with "Simple Seed Organizer" under it
- [x] 1.3 The footer offers Simple Seed on any page: a post, a category page and the homepage each show the Simple Seed line and a button that opens the app
- [x] 1.4 The email signup stays first: the signup band still sits above the Simple Seed call to action, unchanged
- [x] 1.5 A seed gift carries the Simple Seed mention: in the gift guide, a reader reaching a seed-related gift sees a link to Simple Seed and a plain line saying Katy built it
- [x] 1.6 The affiliate disclosure is unchanged: the gift guide's affiliate disclosure reads as before, and the "I built this" line is separate from it
- [x] 1.7 Each link carries its spot's tag: every Simple Seed link on PL&C carries `utm_source=plc`, `utm_medium=referral` and its spot's campaign name
- [x] 1.8 Simple Seed records the source before launch: a tagged test visit from each spot shows in Simple Seed's GA4 with source `plc` and the right campaign, before the links go live
- [x] 1.9 The comparison weighs every kind of option fairly: it covers boxes and binders, spreadsheets and apps, gives each app's price (Simple Seed at $15 a year) and says plainly that Katy built Simple Seed
- [x] 1.10 The seed viability explainer links to Simple Seed where it fits: it answers "how long do seeds last" from sources first, and any Simple Seed mention carries the disclosure and the article's campaign tag
- [x] 1.11 Nothing publishes without Katy: each article stays a WordPress draft until Katy approves it, and publishes only with Yoast SEO at 85 or higher

## 2. Prototype shell

There is no app code here: every change lives in WordPress. The mocks were rendered from the live site with the proposed blocks added.

- [x] 2.1 Proposed header, footer and phone menu rendered from live HTML and placed on Figma page `10.2 Proposed — Tools menu item` (`20:2`); Katy approved the design 2026-12-06

## 3. Implementation

Order matters: tracking is checked before any link goes live, and the footer gets its own menu before the submenu exists, so Explore never shows "Tools".

- [x] 3.1 Save a rollback copy of the current header and footer template parts, `wp_navigation` 99 and the Additional CSS (WordPress revisions are the main rollback; the fast copy is in wp-admin `localStorage` key `plcToolsBackup-2026-12-06`, taken before any edit: header 1,621 chars, footer 5,229, nav 639, CSS 1,633)
- [x] 3.2 Check tracking first: open the app with the `header`, `footer` and `gift-guide` tagged URLs and confirm each visit in GA4 with source `plc`, medium `referral` and the right campaign (→ 1.8). Done 2026-12-06 in DebugView (Simple Seed property 383008267): three fresh browsers each logged a `page_view` with campaign `header`, `footer` and `gift-guide`, source `plc`, medium `referral`. Realtime's first-user cards hadn't attributed the new users yet, so DebugView is the receipt. Two notes for the readout: a tagged link opened inside an already-running app session keeps that session's source, and Katy's own visits are tagged `traffic_type=internal`
- [x] 3.3 Create the `wp_navigation` "Footer" menu with Blog, Guides, Projects, Gifts and About, and point the footer's Explore column at it; confirm the footer looks unchanged (menu id 1512; logged-out footer still lists Blog, Guides, Projects, Gifts, About)
- [x] 3.4 Add the "Tools" Navigation Submenu (no URL) to `wp_navigation` 99 before About, with one child, "Simple Seed Organizer", linked with `utm_campaign=header` (→ 1.1, 1.2, 1.7)
- [x] 3.5 Add Additional CSS marked `/* Gardening Tools */`: the desktop dropdown (black, white text, 1px `#ffffff33` border, 10px/20px padding, min-width 240px, scoped to `min-width: 600px`) and the phone overlay child (left-aligned, 20px text; the label sits 44px in from "Tools", as in the approved frame)
- [x] 3.6 Add the footer's fourth column (widths 40/25/25/rest): label "TOOLS", the line "Simple Seed Organizer keeps your seed stash and a use-first list on your phone. I made it." and an outline "Try Simple Seed" button with `utm_campaign=footer` (→ 1.3, 1.4, 1.7)
- [x] 3.7 Add the gift guide entry to post 324 in the ADHD section, right after the VIVOSUN heat mat: heading "Simple Seed Organizer (I made this)", two sentences on what it does, the price as the app shows it that day, and a note that it's Katy's own app, not an affiliate link; `utm_campaign=gift-guide` (→ 1.5, 1.6, 1.7)
- [x] 3.8 Note in `sites/peaceloveandcompost/README.md` that the "Primary" and "Footer" menus must be kept in sync, and where the Tools CSS lives
- [x] 3.9 Draft the seed organizing comparison as a WordPress draft: research competitor apps and prices on the day, cover boxes and binders and spreadsheets, disclose Katy's connection, tag links with the article slug, add a painted cover in the month-thumbnail style, Yoast SEO ≥85 (→ 1.9) (draft post 1518, "Seed Organizer Options: Boxes, Binders, Spreadsheets and Apps"; six apps priced as listed 2026-12-06, Seed Stash's billing period not stated on its store page and the article says so; cover media 1519; Yoast SEO 94, readability 90)
- [x] 3.10 Draft the "how long do seeds last" explainer the same way, answering from extension sources before any app mention (→ 1.10) (draft post 1522; chart from six extension sources; app mention last, with disclosure and `utm_campaign=how-long-do-seeds-last`; cover media 1523; Yoast SEO 93, readability 90. Both covers are on Figma page `11 Proposed — seed article covers`)
- [x] 3.11 Send Katy both drafts for review; publish each only on her OK (→ 1.11) (Katy approved both 2026-12-06; published the explainer first so the comparison's link to it never 404s; both live logged out with one title, og:image, canonical, tagged app links and working internal links)

## 4. QA

- [x] 4.1 Manual walkthrough, logged out: homepage, one post, one category page and the gift guide at 1440, 1024, 980 and 390px. Open the dropdown, tap the phone chevron, click each Simple Seed link and confirm it lands on the app with the right tags
- [x] 4.2 Automated smoke (checklist): fetch the homepage, a post, a category page and post 324 logged out, list every `simpleseedorganizer.app` link, and confirm each carries `utm_source=plc&utm_medium=referral` and a known campaign; fetch `wp_navigation` 99 and "Footer" and confirm only 99 holds the submenu
- [x] 4.3 Capture the live header, footer and phone menu onto Figma page 10.2 beside the approved frames, and note any mismatch (done: LIVE column on page 10.2, frames `21:4`–`21:14`; no mismatches)
- [x] 4.4 Open one draft PR with the change artifacts and the README note (PR #745)
