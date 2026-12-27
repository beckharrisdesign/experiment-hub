## Human anchor

> write a proposal to get the real logo for simple seed organizer into the landing page after we do the ux review work

> strike that -- use this one

— Katy, 2026-12-27. The second line swapped the source file: the logo comes from Canva design `DAHe8kxibts`, her Simple Seed branding kit, not the older file she sent first.

## Outcomes

- **Who:** Gardeners who open simpleseedorganizer.app without signing in, many of them arriving from the Peace Love & Compost blog.
- **Job:** Recognize Simple Seed Organizer by its own logo, from the browser tab to the footer.
- **Done when:**
  - The landing page header and footer show Katy's tulip logo, with her lettering for the name, on desktop.
  - On a phone, the header shows the tulip alone at a size that reads clearly, beside Sign in and Create account.
  - "by Peace Love & Compost" still sits with the logo in the header and footer.
  - The browser tab and a phone home screen show the tulip.
  - The logo stays sharp at every size, and screen readers still hear "Simple Seed Organizer by Peace Love & Compost".
  - The UX review fixes were live first, and none of them changed.
- **Not doing:**
  - The 22 UX review fixes. They need their own change, and this one waits for it.
  - The signed-in app's header. It keeps the current mark until its own design round (round two of `seed-organizer-plc-pivot`).
  - Redrawing the logo, or editing the Canva file.
  - A picture for shared links. The site has none today, and that is a separate job.
  - New page colors. The landing page keeps the Peace Love & Compost look approved on 2026-12-23.

## Why

The site doesn't show the real logo. What it shows today, checked on the live site and in the code on 2026-12-27:

| Place                       | Today                                                                                          |
| --------------------------- | ---------------------------------------------------------------------------------------------- |
| Landing header and footer   | A small green sprout, drawn in code, in a white circle. The name is set in Fraunces, on black  |
| Other signed-out pages      | The same header and footer                                                                     |
| Signed-in header            | The same sprout, on dark green                                                                 |
| Browser tab                 | The stock black triangle that came with the app's starter code                                 |
| Phone home screen           | Nothing. The app points to `icon-192.png`, which opens "Page not found", and `icon-512.png`, which isn't in the code either |
| Fixed landing page in Figma | Still the sprout. On the phone, the name is cut to "Simple Seed"                               |

## What changes

### Which version goes where

The Canva file had six pages when this was written. All six use one tulip, and pages 1 to 5 use one lettering style.

| Place                  | Version                                           | Closest Canva page |
| ---------------------- | ------------------------------------------------- | ------------------ |
| Header, tablet and up  | Tulip with the name beside it, blog line below    | 1 (wide)           |
| Header, phone          | Tulip alone                                       | 6 (icon)           |
| Footer, every size     | Tulip with the name beside it, blog line below    | 1 (wide)           |
| Browser tab, app icons | Tulip alone, green on peach                       | 6 (icon)           |

The stacked versions (pages 2 to 5) aren't used here. A 64px header is too short for them.

- **Phone:** the wide logo is about ten times as wide as it is tall. The fixed phone header leaves 119px for it, which would make the tulip about 12px tall. Alone, the tulip can stay at 44px.
- **Tablet:** at 768px the wide logo and the full menu are a tight fit. The design round settles the size, and falls back to the tulip alone if it doesn't fit.

### Does the landing page need a light-background logo?

**No.** The logo appears in the header and the footer, and both are black. The one light version needed is the tulip for the tab and app icons, and page 6 already has it. The file has no light-background version with the name.

### Color on black (Logo D1)

**Decided 2026-12-27: 1, all peach.** Katy: "Logo 1". Her answer also approved this proposal.

No page in the file has a black background, so one color pair moves onto black. Neither pair needs a new color.

| Option                           | From page | Name on its Canva background                                 | Name on the site's black |
| -------------------------------- | --------- | ------------------------------------------------------------ | ------------------------ |
| **1. All peach** _(chosen)_      | 3, 4, 5   | 3.8:1 on green, 3.1:1 on terracotta, 5.2:1 on brown          | 17.1:1                   |
| **2. White tulip, green name**   | 1, 2      | 2.8:1 on dark green                                          | 7.2:1                    |

![The wide logo on black in both color pairs, at about header size](assets/logo-d1-on-black.png)

_Rough preview: the wide logo from page 1, recolored from a small Canva preview picture. The sharp version comes with the SVG._

Both read well on black. Peach was recommended because it is one color, it has the stronger contrast, and it matches the tulip on page 6 that becomes the tab icon.

Accessibility rules don't set a contrast minimum for logos. For comparison, large text needs 3:1, so the light green name on dark green (pages 1 and 2) is hard to read at small sizes. That matters for other uses of the logo, not for this page.

### Getting the artwork out of Canva

1. **Format: SVG.** It stays sharp at any size and can sit inside the page's code, as the current mark does. The tulip is already an SVG inside Canva.
2. **How:** Canva's own Download menu offers SVG on paid plans. The Canva connection used by agents offers PDF, PNG, JPG, GIF, PowerPoint and video, but not SVG. So the clean route is one download by Katy: pages 1 and 6, SVG, transparent background.
3. **Fallback:** a PDF export converted to SVG. It counts only if the result has real outlines and no embedded picture. That hasn't been tested yet.
4. **Lettering becomes outlines,** so the site doesn't load another font. The page's own text stays in Fraunces.
5. **Checks before it goes in:** no embedded pictures, no font references, trimmed edges, and a side-by-side match with the Canva page at 44px and at 400px.

### One thing to know about the tulip

The tulip is artwork from Canva's library, uploaded by another account. It isn't exclusive to Simple Seed. Canva says library graphics aren't suitable for a trademark, because other people can use them too. This doesn't block using it on the site. It matters if Simple Seed ever wants to register its logo.

## Order of work

**This change can't be built yet.** As of 2026-12-27 the 22 UX fixes exist only as a design. There is no branch, pull request or OpenSpec change that builds them, and the live page is the one from 2026-12-23.

| Step                          | Waits for                                                     |
| ----------------------------- | ------------------------------------------------------------- |
| 1. This proposal              | Approved 2026-12-27, with Logo D1                             |
| 2. Spec                       | Step 1                                                        |
| 3. Figma round and design.md  | Step 2, and Katy's OK on the fixed landing page               |
| 4. Tasks                      | Step 3                                                        |
| 5. Build                      | Step 4, the UX fixes merged and live, and the SVG from Canva  |

Two of the fixes change the same header: number 6 adds Create account on the phone, and 13 renames the links. Building the logo first would mean fitting it twice.

A full Simple Seed brand kit is also being made from this Canva file. If it changes the logo before step 3, the design round uses the newer version.

## Figma round

None yet, on purpose. The schema asks for a first round with the proposal, but the page this logo sits on is still being revised. Katy's process for this change is proposal first, then a Figma round.

The round gets its own file, named `simple-seed-real-logo`: today's header, footer and tab icon on one page, and the proposed ones on the next, at 390, 768, 1024 and 1440px. It starts from the fixed landing page as it stands then, and carries over any edits Katy has made by hand.

## Capabilities

### New Capabilities

- `simple-seed-logo`: which logo version appears where on the signed-out pages and icons, how small it may get, and what screen readers hear.

### Modified Capabilities

None.

## Impact

- **Code:** `experiments/simple-seed-organizer/prototype/app/`
  - `components/Lockup.tsx`, which the header and footer share. Changing it updates every signed-out page, not only the landing page.
  - A new logo component. `components/LogoMark.tsx` stays, because the signed-in header still uses it.
  - `app/favicon.ico`, `public/icon-192.png`, `public/icon-512.png` and an Apple touch icon.
- **MVDS:** the header, footer and buttons stay MVDS components on the blog's tokens. The logo keeps its own colors in its own file, as the current mark does.
- **Until round two:** someone who signs in sees the tulip change back to the sprout in the header.
- **Going live** is a separate deploy with Katy's yes, because merging doesn't publish this site.
- **Risk:** low. Two shared pieces and four icon files, and it can be undone in one step.

## How we'll know

- Katy recognizes her logo in the header, footer and browser tab on her own phone and laptop.
- The header fits on one line at 390, 768, 1024 and 1440px, with no menu item pushed off.
- The checks from the UX fixes still pass.

**Decision rule:** if the wide logo can't sit beside the full menu at 1024px with the name still easy to read, the header uses the tulip with the name in Fraunces, and Katy sees both before anything is built.

## Optional links

- PRD: `experiments/simple-seed-organizer/docs/PRD.md`
- Experiment directory: `experiments/simple-seed-organizer/`
- Current look: `openspec/changes/seed-organizer-plc-pivot/`
- Notion: [Simple Seed Organizer](https://app.notion.com/p/399b908d7b378066856ee828e8301f9f) (status and decisions)
- UX review: Katy's Simple Seed review file in Figma, pages `03 Proposed changes` (`29:959`) and `04 Fixed landing page` (`31:1005`). The design round links it once the fixed page is approved.
- Canva's guidance: [logos and trademarks](https://www.canva.com/help/trademarks-logo/), [download file types](https://www.canva.com/help/download-file-types/)
