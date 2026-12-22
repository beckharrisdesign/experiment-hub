## Context

Dither is a static Astro site with one vanilla-TS island (`experiments/image-dithering/prototype/`), styled with MVDS tokens and served by the hub at `dither.beckharrisdesign.com`. The home page and the five material pages share `src/components/ToolPage.astro`. The engine already turns an image into grayscale and has a Threshold effect, and it runs in a web worker. Nothing in it makes vector outlines yet.

Two facts about DXF files shape this design:

- **A DXF's unit is only a label, and software can ignore it.** xTool's help page says its importer uses the file's unit when "Auto Detect Units" is on, and its own setting when it's off ([xTool: Import & Parse Vectors](https://support.xtool.com/article/2520)). LightBurn users describe the same kind of switch ([forum thread](https://forum.lightburnsoftware.com/t/dxf-size-importing-incorrectly-help-please/176362)).
- **Older DXF versions can't carry the label.** `$INSUNITS` arrived with AutoCAD 2000 ([FreeCAD tracker](https://tracker.freecad.org/view.php?id=3494)).

A correct file can therefore still open at the wrong size. The page has to tell people which unit to choose, as well as writing the label.

## Goals / Non-Goals

**Goals:**

- Drop an image, look at the outlines, set a width, download. The finished size is always visible in mm and inches.
- A download that opens at the set size in LightBurn and xTool Creative Space.
- Home page copy that uses the three head terms, with one-click links to Halftone and to the converter.
- Page views and downloads per page in the weekly readout.

**Non-Goals:**

- Grayscale or colour tracing, centre-line tracing, smooth curves, layers, or editing outlines. This version traces solid black and white only.
- Invert or mirror on the converter.
- A halftone page of its own, or any change to how the home page tool works.
- Restyling existing pages.

## User flow / IA

1. A searcher lands on `/jpg-to-dxf/`. The hero says what it does. The breadcrumb leads to the main tool.
2. **Step 1, Image.** A sample logo is already loaded. They drop, paste or choose their own JPG or PNG.
3. **Step 2, Trace and set the size.** The preview shows the outlines. They move the darkness cut-off if needed, pick mm or inches, and set a width.
4. They press **Download DXF**. The line under the button names the file's unit.
5. Below the tool: how to convert, why a DXF opens at the wrong size, dots for photos (links to the main tool), and questions.

From the home page, "halftone generator" in the intro opens step 2 with Halftone selected. A line under the explainer and one new question link to the converter.

| State | What the page does | Drawn |
| --- | --- | --- |
| Ready | Outlines, count, size in both units, Download on | Yes |
| Size looks like a unit mix-up | Asks "Did you mean 100 mm?" with a one-click fix. Download stays on | Yes |
| No outlines | "No shapes found" and what to try. Download off | Yes |
| Tracing | The last preview stays, and Download is off until the new outlines arrive | No |
| Not a JPG or PNG | "Use a JPG or PNG" beside the drop area. The current image stays | No |

## Visual design / Figma

| Item | Value |
| --- | --- |
| Primary file URL | <https://www.figma.com/design/PFCVknUGN19X9lXDnExII1/dither-expand-dxf> |
| As-is frame(s) | Page `01 Current state` (1:2): **As-is · Home · Desktop 1024** (3:171), **As-is · Home · Mobile 480** (3:273). Rebuilt from `ToolPage.astro` and `page.css` as editable layers and compared with the page running locally on 2026-12-22. The effect tiles are its real canvases. `/jpg-to-dxf/` has no as-is because it doesn't exist yet. |
| Proposed frame(s) | Page `02 Proposed` (1:3). Converter: **Proposed · JPG to DXF · Desktop 1024** (4:15), **· Mobile 480** (4:107), **Proposed · Size check · Desktop 1024** (4:200), **Proposed · No shapes found · Desktop 1024** (4:251). Home: **Proposed · Home · Desktop 1024** (4:296), **· Mobile 480** (4:402). |
| Proposed, round 02.1 | Page `02.1 Proposed — site header` (17:308): **JPG to DXF · Desktop 1024** (17:312), **· Mobile 480** (17:395), **Home · Desktop 1024** (17:477), **· Mobile 480** (17:564). Copied from round 02, with the site header added and the converter's breadcrumb removed. |
| Libraries / version | **MVDS Core**, subscribed as a team library (checked with `get_libraries`, 2026-12-22). Button and Input are MVDS instances. Colours, type styles and standard spacing come from MVDS. Five site-only pieces (step number, segmented control, slider, effect tile, sample canvases) are on page `00 Components` (0:1), because MVDS Core has no match for them. |
| Code Connect | N/A: the site is Astro and vanilla TS with no shared React components. |
| Breakpoints | S · 480 and L · 1024 for both pages. The two extra states are drawn at 1024 only and stack like the main mobile frame. |
| Status | Round 02 approved by Katy, 2026-12-22, as drawn. Round 02.1 drawn the same day at her request; she approves it by merging the header's pull request. |

**File rules for this change.** The file title is the change ID. Each round gets its own new page: `02.1 Proposed — <what changed>`, then `02.2`, and so on. A built round is never edited in place. Before a new round, re-read the latest page and carry forward anything edited by hand. All spacing is auto layout, including the space between frames.

Exports of the proposed frames are in [`assets/`](assets/).

## Decisions

### Converter page

1. **Two steps, both open.** The main tool locks later steps because each pick feeds the next. Here everything depends on one picture, so there's nothing to unlock and no Next button.
2. **One trace control.** "Darkness cut-off" sets how dark a pixel must be to count as part of the shape. It starts at 50%.
3. **The width is the width of the outlines, not of the image.** Blank margins around a logo are left out, so a 100 mm setting measures 100 mm in the laser software. Height follows from the outlines and is read-only.
4. **Switching units converts the number, so the real size stays the same.** "Use 100 mm" in the size check does the opposite on purpose: it keeps the number and changes the unit, which is the actual mistake it fixes.
5. **The size check asks and never blocks.** It appears when the longest side is over 610 mm (24 in) or under 10 mm. It always shows both units and asks whether the other one was meant. The one-click fix appears only when the same number in the other unit lands inside the range. Both limits are starting points, kept as constants.
6. **The converter has its own width limit: 1 to 5,000 mm.** The PNG export stops at 2,000 mm, which would quietly change 100 in (2,540 mm) before the size check could ask about it.
7. **The file's unit is named under Download.** Laser software can ignore the label inside the file, so the person needs to know which unit to choose.

### Site header (round 02.1)

- **Every page gets a sticky bar with both tools in it.** Katy, 2026-12-22: "we need a mvds compliant persistent header to make it obvious that you can do either of the two conversions now." It follows MVDS Chrome (top, 64 px) and MVDS Button, as plain elements because the site has no React.
- **The filled button is the current tool, the outlined one is the other.** Material pages count as Dither & halftone. Both are plain links, so they work without JavaScript.
- **The converter loses its breadcrumb.** It showed the converter as a page inside the other tool. Material pages keep theirs, because they are inside it.
- **Scrolling leaves room for the bar,** so a step or a focused control never ends up underneath it.

### Trace and file

8. **Write the tracer ourselves.** Grayscale, cut-off, follow the edges (each placed between two pixels by how gray they are, so smooth curves stay smooth), then drop points that move a line by less than half a source pixel. The best-known tracer, Potrace, is GPL-licensed, and curve fitting isn't needed for this version. It runs in the existing worker.
9. **The preview and the file use the same outline data.** What's drawn is what's written, holes included, as closed shapes.
10. **Large images are traced at no more than 2,000 px on the long side.** Shapes smaller than 4 pixels are dropped as specks. The outline count shows what's left.
11. **Write DXF version AC1015 (AutoCAD 2000) with closed `LWPOLYLINE`s and `$INSUNITS`** set to 4 for mm or 1 for inches. Coordinates are in the chosen unit, with Y flipped so the drawing isn't upside down. If either program rejects the file in the import test, fall back to R12 `POLYLINE`s, which carry no label. That would change the spec, so it comes back to Katy first.
12. **Transparent pixels count as white,** and the file is named `<image name>.dxf`, or `converted image.dxf` when the image has no name of its own, such as a pasted one (Katy, 2026-12-22). The name stays on the device.

### Search and links

13. **Titles.** Home: "Image Dithering & Halftone Generator — Free, In Your Browser" (60 characters, the limit). Converter: "JPG to DXF Converter — Free, Right Size, No Upload" (50).
14. **The home H1 stays "Dither & Halftone Generator".** It's the product's name, and it already contains "halftone generator". The title and intro carry the other two terms.
15. **The halftone link is `?effect=halftone#step-effect`,** read by `stateFromSearch` in `src/lib/url.ts` beside `?material=`. The canonical has no query string, so this doesn't create a second page for Google. An ordinary click switches the tool in place instead of reloading, so an image that's already been added isn't lost.
16. **The converter is its own Astro page and island,** sharing the head, hero and image picker with `ToolPage.astro`. Neither page loads the other's script. Each keeps the 60 KB gzipped limit.
17. **The sitemap, canonical, share image, FAQ and structured data work as on the material pages.** The visible FAQ and its JSON-LD come from one source.

### Analytics and readout

18. **`dxf_downloaded` sends the unit and nothing about the image.** It's added to `analytics-events.json` and goes through the same code as `png_downloaded`. A sample-logo download counts too, as the sample photo's does today.
19. **The readout gets a row per page** from GA4 Labs page paths, filtered to the Dither host. Key URLs with no visits show 0. Totals and checkpoint columns don't change.

## Risks / Trade-offs

- **The import was untested when this was written.** Katy ran the import test on 2026-12-22 and it passed (tasks.md 5.5). Until then, the unit behaviour of LightBurn and xTool Creative Space came from a help page and forum posts. Mitigation: the import test in both programs, in mm and inches, is part of done. The copy naming both programs waits for it.
- **Straight segments can look faceted at large sizes.** A small image set to a large width shows its pixels as short lines. Mitigation: the preview shows the real lines. Smooth curves are a later change if people ask.
- **Photos trace badly.** They become blobs, and possibly thousands of outlines. Mitigation: the page says so and points to the dither tool.
- **The size-check limits are guesses.** A real 700 mm sign gets a question it didn't need. That costs one glance, since nothing is blocked. A typing slip that lands between 10 and 610 mm isn't caught, but the size in both units is always shown.
- **The home title sits at the 60-character limit.** Google may shorten or rewrite it. The head term comes first, so it survives.
- **The home intro loses "For designers and laser makers".** It makes room for the search terms. Laser use still appears in the same sentence.
