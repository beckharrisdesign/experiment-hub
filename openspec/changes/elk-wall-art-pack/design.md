## Context

The $3 pack makes six hoop photos from one uploaded design (`lib/etsy-listing-kit/generator.ts`).
The landing page leads with the free listing check, which only works on two W&H fixture
listings because production has no Etsy API key. This change puts the pack first and adds wall
art & printables as a second product type, in two PRs (see proposal).

Today's flow is stateless until checkout. The browser keeps the uploaded `File`. Preview posts
it to `/api/preview` and gets six watermarked data URLs back. Checkout posts the same file
again, and `createOrder` stores it and the UTM fields in `elk_orders`. Fulfillment regenerates
the pack from the stored file after the webhook.

## Goals / Non-Goals

**Goals:**

- A landing page that offers only the pack, in the kit's existing look.
- A product type chosen before upload, carried through preview, checkout, order, fulfillment,
  result and zip.
- A wall-art placement path that keeps a print whole, and six wall-art scenes.
- Embroidery output unchanged, proven against saved reference images.

**Non-Goals:**

- Anything on the evaluation path (`/check`, listing-seeded checkout). It stays in code, unlinked
  from the landing page.
- Angled room shots, sets of several prints, PDF or CMYK input, any image generation at run time.

## User flow / IA

1. A seller arrives at `/` (or `/?type=wall-art` from a wall-art ad).
2. "What are you selling?" shows two options. With no `type` in the link, neither is selected,
   and the upload area says "Choose what you're selling to upload your design" with its button
   disabled. Paste is ignored until a type is set.
3. The seller picks a type. The upload area turns on, and its wording follows the type ("Drop
   your print here", "PNG · JPG · SVG · up to 20 MB · any shape, kept whole").
4. Upload → preview of six watermarked images for that type → pay $3 → result page and email,
   as today.
5. Switching type after a preview re-runs the preview from the same file. The seller does not
   upload again, because the browser still holds the file.

**First PR:** the choice isn't shown. Every upload is Embroidery, and the hero says "embroidery
design … hoop photos" so the page doesn't promise what PR 2 adds. The `type` link is read but
only `embroidery` is accepted, so `?type=wall-art` falls back to Embroidery until PR 2. No ad
points there before then.

## Visual design / Figma

| Item                | Value |
| ------------------- | ----- |
| Primary file URL    | [elk-wall-art-pack](https://www.figma.com/design/A0iegd8mnikPIb6q8XzY2V) |
| As-is frame(s)      | Page `01 Current state`: `As-is · Desktop 1024 · Landing` (`4:5`) and `As-is · Mobile 480 · Landing` (`4:6`), screenshots of the live page taken 2026-12-03 |
| Proposed frame(s)   | Page `02 Proposed` (round 02, rough, proposal time): landing `1:197`, wall-art scenes `1:211`. Page `02.1 Proposed — production styling, type choice states, mobile`: `Desktop 1024 · no type chosen` (`4:8`), `Desktop 1024 · Wall art chosen` (`4:35`), `Mobile 480 · Wall art chosen` (`4:62`), `Desktop 1024 · first PR (embroidery only)` (`4:89`) |
| Libraries / version | None on 02.1. The kit has its own look in `app/etsy-listing-kit/elk.module.css` (Fraunces headings, Inter body, terracotta `#b24a2e`, ochre `#d99a2b`, cream `#fdf3ee`), so the frames copy those values rather than MVDS components (decision 1). Round 02 used MVDS Core buttons and is superseded on look only. |
| Code Connect        | N/A. The kit's components are local CSS-module markup, not MVDS components. |
| Breakpoints         | S · 480px mobile (options stack, trust row stacks) / L · 1024px desktop |
| Status              | Round 02.1 built 2026-12-03, waiting on Katy's review. Scene frames stay at round 02 placeholders until the template photos exist (decision 8). |

## Decisions

1. **The kit's own look, not MVDS components.** The live page is styled by `elk.module.css`, set
   when the kit launched, and the frames have to look like what will ship. Round 02 used MVDS
   default buttons (black), which the page would never render.
2. **The type choice is a two-option radio group of cards,** above the upload. Each card has a
   title and one line on what you get ("Framed, room and size-guide photos", "Hoop photos on
   fabric"). Selected is a 2px terracotta border on cream with a ✓. It is a real `radiogroup` with
   arrow-key movement, and nothing is preselected unless the link says so, so the page never
   guesses.
3. **The type is sent with every request, and the order is the source of truth after checkout.**
   `type` is a form field on `/api/preview` and `/api/checkout`, and both refuse a missing or
   unknown value with a plain error. `elk_orders.product_type` is `text`, nullable, checked to
   `embroidery` or `wall-art`. The upload path always sets it; evaluation-path orders leave it
   null. Fulfillment, `/api/order` and `/api/download` read it from the row. `PACK_ITEMS` becomes
   a map from type to its six items.
4. **A separate placement path for prints.** `placePrint(design, scene)` never calls
   `trimToAlpha` or `knockoutFlatBackground`. It fits the print inside the mat opening with
   `fit: contain` and no crop, lets the mat absorb the leftover space, composites with normal
   blend, then lays the scene's glare image over the glass at low opacity. Each scene records the
   rectangle it placed the print in, which is what the ratio tests read.
5. **The close-up is its own photo.** *(Amended 2026-12-03 by decision 8: the close-up is a
   generated template where the frame fills most of the photo, so the paper and mat texture are
   real detail. The earlier plan, a 2× render cropped to 2000px, is dropped.)* A file under 2000px on its long side gets a warning, not a refusal: "This file is
   small, so the close-up may look soft."
6. **One template per orientation.** Scenes 1, 2, 3 and 5 each have a portrait, a landscape and a
   square template, chosen by the print's ratio. Any ratio fits by the mat, so there's no
   template per ratio. The size guide (scene 4) is one wall photo with frames drawn to scale in
   code. The digital-download card (scene 6) is drawn in code, like the cards in `scenes.ts`.
   That makes 12 photo templates and 1 wall photo per vibe (decision 11).
7. **Files stay PNG, JPG and SVG up to 20 MB** in this change. PDF and CMYK are left for later.
8. **Scene templates are generated once, reviewed in Figma, and stored.** *(Amended 2026-12-03,
   Katy: "I don't want to produce template photos this time around … at least not manually";
   "Generate once".)* An image model makes each empty-frame scene one time, on a page of this
   change's Figma file; Katy approves them there before they ship. They are exported to
   `assets/mockups/wall-art/`. Each is generated with the mat window filled flat magenta
   (`#FF00FF`), which code finds to within a pixel and records as a rectangle, the way the hoop
   templates record their fabric circle. At render time code fills that window with mat (shading
   carried across from the surrounding mat, plus its grain) and cuts a new bevelled window to the
   print's own ratio, so any print shape looks mounted rather than padded. The image models
   return 1024px, so templates are upscaled to 2000px; the print itself is placed at 2000px and
   stays sharp. *(Pilot 2026-12-03: gpt-image's window was flat and straight to 1px; Gemini's was
   textured and dropped.)* Nothing is
   generated per order: every buyer gets the same reviewed scenes, previews cost nothing extra,
   and the print is still placed by `placePrint`, so the ratio and border guarantees hold.
   A template is kept only if it meets Katy's four bars (2026-12-03):
   - **Accurate to the source image:** the print shows exactly as uploaded. Guaranteed by code;
     the template only supplies the frame and room.
   - **Clear and simple:** front-on, one frame, uncluttered, nothing competing with the print.
   - **Lawful:** no people, brands, logos, readable text, or recognisable artwork, furniture
     designs or places in the scene.
   - **Doesn't look AI-made:** ordinary daylight, real materials, small imperfections, no glow,
     no impossible geometry. Any template that reads as generated is regenerated or dropped.
9. **No extra tracing protection for prints.** Wall-art sellers already show the whole print on
   their listings, and the preview stays watermarked until payment. Scene 5 shows the print on
   paper on a desk, not as a crisp flat file.
10. **Embroidery is frozen by reference images.** Before `generator.ts` changes, PR 1 saves
    JPEGs for 3 test designs × 6 scenes under `tests/etsy-listing-kit/fixtures/reference/`.
    `sharp` is already pinned at `0.34.5`.
11. **The wall-art seller picks a vibe.** *(Added 2026-12-03, Katy: "Seller picks".)* Each vibe is a
    room style with its own full template set (decision 6), mixing plain walls with odd-numbered
    groupings of 3 or 5 where the seller's print is the large centre frame and the others hold
    quiet generated pieces. Pilots on Figma page `03` (`10:2`): warm cozy, dark academia, woodsy
    apothecary, Scandinavian morning, boho. The choice appears under the type cards once Wall art
    is picked, with the first vibe preselected so the preview can run at once; switching re-runs
    the preview from the held file, like a type switch. `vibe` is a form field on preview and
    checkout, refused if unknown, and a new nullable `elk_orders.vibe text` column (migration
    037) carries it to fulfillment, the order route and the download route. Embroidery orders
    leave it null.
    **Launch vibes** *(Katy, 2026-12-03: "Japandi, dark academia, and woodsy apothecary")*, in
    this order:
    - **Japandi** (first, so preselected): pale oak, linen, washi light, a single branch. The
      most neutral light, so a print's own colours shift least.
    - **Dark academia:** deep green, walnut panelling, old books with blank spines, candlelight.
    - **Woodsy apothecary:** plaster, dried herbs, unlabelled glass bottles, botanical sketches.
      Katy's shorthand is "Harry Potter"; the prompts stay generic (no wands, owls, crests,
      castles or anything from the books or films), which the lawful bar requires.
    Warm cozy, Scandinavian morning and boho stay as pilots until burst 3 shows which vibes
    sellers pick.
    The close-up is the frame filling most of the photo, still front-on, so its window is found
    the same way. Print on paper is a top-down shot of a magenta sheet on a desk, filled with
    lit paper white instead of mat.

## Risks / Trade-offs

- **Free mockups.** Frame mockups are easy to find free, unlike hoop mockups, so the pack has to
  win on speed and on being six finished images rather than one template. Burst 3's keep-or-close
  rule is the check.
- **Render time.** Six composites per pack (about 2s locally) have to fit in the preview route's 60s
  limit on Vercel. Time it in PR 2 against a 20 MB file before wiring the UI.
- **Generated templates can look generated** (decision 8). Katy's review in Figma is the gate,
  and a scene that fails it is regenerated or left out of the pack.
- **The first PR narrows the page to embroidery.** For the weeks between the two PRs, the landing
  page is more embroidery-specific than today's, which hasn't mattered so far because no ads are
  running.
