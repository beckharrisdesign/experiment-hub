## Context

Simple Seed Organizer's signed-out pages are green, set in Inter and styled with values typed into each file. Katy approved a new look for them on MVDS with Peace Love & Compost (PL&C) tokens, plus a blog section above the signup form (round 02.6, 2026-12-23). She approved both specs the same day.

Four facts about the app shape this design:

- **One address, two screens.** `/` shows the landing page or the seed list, depending on who is signed in. Both load the same stylesheet.
- **The landing page draws in the browser**, after the sign-in check. The server sends a header and a spinner.
- **The password reset link signs people in.** Someone choosing a new password already has a session, so "signed out" can't be the test for which look to show.
- **Signed-out pages turn off pinch zoom** (`userScalable: false` in `app/layout.tsx`). That fails WCAG AA, which the spec requires.

## Goals / Non-Goals

**Goals:**

- The landing, pricing, sign-in, password reset, privacy and terms pages match Figma at 390, 1024 and 1440px.
- The blog section shows Katy's copy, changes with the month, and counts each click.
- The signed-in screens look exactly as they do today until their own round is approved.

**Non-Goals:**

- The signed-in app's new look. It gets its own Figma round.
- The address. Links to the organizer stay as they are until Katy decides.
- Changing plans, prices, how signup works, or what the server sends to search engines.
- Working around MVDS gaps in this app.

## User flow / IA

1. **Landing page, signed out:** hero, features, pricing, "Stop struggling with your seed collection.", **From the blog**, signup, footer.
2. **From the blog:** "Visit the blog" opens the blog's home page. The month card opens this month's planting guide. The seed life card opens "How long do seeds last?". All open in the same tab.
3. **Header on every signed-out page:** the logo with "by Peace Love & Compost" goes to `/`. Features, Pricing and "Get started" go to those parts of the landing page. On a phone the header keeps only Login, as today.
4. **Footer on every signed-out page:** Peace Love & Compost, Privacy Policy, Terms of Service, Contact.
5. **Sign-in and password reset:** same steps and messages as today.

## Visual design / Figma

| Item                | Value                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Primary file URL    | [`seed-organizer-plc-pivot`](https://www.figma.com/design/Vqr6VBy0O2D30LnymVIIC9)                                                                                                                                                                                                                                                                                                             |
| As-is frame(s)      | Page [`01 Current state`](https://www.figma.com/design/Vqr6VBy0O2D30LnymVIIC9?node-id=34-941) (`34:941`), captured from the app running locally on 2026-12-23. Desktop 1440 / Phone 390: Landing `34:945` / `34:947`, Sign in `34:949` / `34:951`, Pricing `34:953` / `34:955`, Reset password `34:957` / `34:959`, New password `34:961` / `34:963`, Privacy `34:965` / `34:967`             |
| Proposed, approved  | Page [`02.6 Proposed — landing with matched pair`](https://www.figma.com/design/Vqr6VBy0O2D30LnymVIIC9?node-id=28-73) (`28:73`): Landing Desktop 1440 `28:84` (blog section `28:484`), Sign in Desktop 1440 `28:381`, Sign in Phone 390 `28:434`                                                                                                                                              |
| Proposed, new       | Page [`02.7 Proposed — phone copy, tablet, remaining signed-out pages`](https://www.figma.com/design/Vqr6VBy0O2D30LnymVIIC9?node-id=34-4) (`34:4`), high fidelity prototype: Landing Phone 390 `34:15`, Landing Tablet 1024 `34:159`, Reset password `34:351` / `34:411`, New password `34:468` / `34:528`, Pricing `34:585` / `34:669`, Legal template `34:807` / `34:869` (desktop / phone) |
| Libraries / version | `@beckharrisdesign/mvds` 0.7.0 in code. MVDS Core in Figma, which trails the package (see the [proposal](proposal.md#mvds-gaps))                                                                                                                                                                                                                                                              |
| Code Connect        | None. Pages are assembled from MVDS components, which own their mappings. `@figma` comments in the files this change rebuilds move to the frames above                                                                                                                                                                                                                                        |
| Breakpoints         | S 480 / L 1024 (BHD Content Types). Drawn at 390, 1024 and 1440. One column below 768px, the 12-column grid from 768px up                                                                                                                                                                                                                                                                     |
| Status              | 02.6 approved 2026-12-23. 02.7 waits for Katy's approval with this document                                                                                                                                                                                                                                                                                                                   |

File and page names follow `rules/figma.mdc`: one file per change, `01` for today's pages, `02.x` for each round. A shown round is never edited.

**What 02.7 adds:**

- The phone landing page carries Katy's copy edits from 02.6: her heading, no intro paragraph.
- The tablet landing page keeps the desktop layouts on a narrower grid (960px of content, 24px gaps).
- Pricing and both password pages use the app's current words.
- Privacy and Terms share one template, with text held to 8 of 12 columns. The prototype shows a sample. The full legal text ships unchanged.

## Month card content

**Draft, for Katy to approve.** Each text is taken from that month's published guide and follows the approved December card. Every title reads "What to plant in [month] in Central Texas". Every link reads "Read this month's guide".

| Month     | Card text                                                                                                 | Cover on the blog              |
| --------- | --------------------------------------------------------------------------------------------------------- | ------------------------------ |
| January   | Cool-season crops to plant from mid-month, plus frost dates and tomatoes to start indoors.                | Onions, painted                |
| February  | Potatoes and nearly every cool-season crop, plus frost dates and seeds to start indoors.                  | Potatoes, painted              |
| March     | Beans, corn, squash and tomato plants from the second week, plus one last round of lettuce.               | Bean seedlings, painted        |
| April     | Nearly every warm-season vegetable, plus when to stop planting tomatoes.                                  | Pole beans, painted            |
| May       | Okra, melons, sweet potatoes and other crops that love heat, plus when to start fall tomatoes.            | Okra in flower, painted        |
| June      | Okra, Southern peas and sweet potatoes for the heat, plus fall tomatoes to start indoors.                 | Okra pods, painted             |
| July      | What you can still plant in the heat, plus when to set out tomatoes and peppers for fall.                 | **Basil photo, upright**       |
| August    | Fall tomatoes and peppers early in the month, then beans, cucumbers and squash.                           | Young tomato plant, painted    |
| September | The last beans and cucumbers, then broccoli, carrots and kale from mid-month.                             | Bush beans, painted            |
| October   | Almost every cool-season vegetable, plus garlic, onion seed and first frost dates.                        | Broccoli, painted              |
| November  | Lettuce, spinach and radishes all month, plus what to plant by mid-month and frost dates.                 | Green and red lettuce, painted |
| December  | _Approved:_ The few cool-season crops still worth sowing, plus frost dates and seeds to order for spring. | Beets, painted                 |

Links follow `/what-to-plant-in-<month>-central-texas/`, except July: `/what-im-doing-in-my-central-texas-garden-in-july/`.

## Decisions

1. **MVDS is installed in the organizer at exactly 0.7.0.** The app is its own workspace member, so the hub stays on its own version.
2. **One preset file, `app/plc-theme.css`, holds the look.**
   - It sets MVDS token names inside `[data-brand="plc"]`, from the table in the [proposal](proposal.md#blog-tokens). The black header and footer use its dark values.
   - Page and component files name tokens only.
   - Error text keeps MVDS's default red, because the blog has no status colors.
3. **The page decides the look, not the session.**
   - `AppShell` puts `data-brand="plc"` on `/pricing`, `/login`, `/forgot-password`, `/reset-password`, `/privacy` and `/terms` for everyone, and on `/` when no one is signed in.
   - Someone signed in who opens Pricing sees the new look, with their Profile link in the header.
   - While `/` checks for a session it shows the PL&C header and spinner, so signed-in people see that for a moment until round two.
4. **A temporary block holds the signed-in look.**
   - MVDS's stylesheet resets corners, shadows, grays and borders for the whole app, not only for pages that use it.
   - A marked block in `app/globals.css` sets those back to today's values. Round two deletes it.
   - Tested on 2026-12-23: 3,484 elements built from the app's own classes, at rest, at 1280px. Without the block all of them changed. With it none did. Hover and open states weren't in that test, so the build compares real signed-in screens before and after.
   - This isn't a workaround for an MVDS gap. It protects screens that haven't moved to MVDS yet.
   - _Not chosen:_ a separate stylesheet for signed-out pages. `/` needs both looks, and two sheets would fight over the same class names.
5. **Fonts:** Fraunces loads through `next/font`, so no request goes to Google from a visitor's browser. Figtree waits for the MVDS gap.
6. **The month card reads the date in the browser, in `America/Chicago`.**
   - The landing page already draws there, so the month is never saved into a built page and no deploy is needed.
   - All 12 months live in one file, `lib/plc-guides.ts`. A test checks every month, including both sides of midnight on the first.
   - A page left open overnight updates on its next load.
7. **Pictures are copied into the app**, not loaded from the blog. A change on the blog can't break the landing page. Each keeps a 3:2 shape at every width. The covers have the title painted in, so alt text describes only the painting.
8. **One helper builds every blog link.** It adds `utm_source=simple-seed`, `utm_medium=referral` and `utm_campaign=landing` or `footer`.
9. **`blog_click` joins the event list** in `lib/analytics-events.ts`.
   - It carries `link`: `blog_home`, `month_guide`, `seed_chart` or `footer`. A month guide click also carries `month`.
   - It goes through `trackEvent`, so it gets the same visitor or internal label as other events.
   - Links are plain links. Nothing waits for analytics.
   - To split the count by link in Analytics reports, `link` has to be registered there once as a custom dimension.
10. **Two fixes come with the rebuild:**
    - Pinch zoom works again, across the whole app.
    - The header's Features, Pricing and "Get started" links lead to the landing page from every page. Today they do nothing outside it.
11. **MVDS gaps become MVDS issues** before the build starts: the six gaps, plus one for the Figma library. The organizer shows MVDS defaults until they land.
12. **Contrast on the preset**, worked out from the token values: the lowest text pairing is 13:1 (`foreground` on `background`). AA needs 4.5:1. Button and field outlines are 13:1 or higher. MVDS draws its focus ring at half strength, which comes to about 3:1 on cream, just past the 3:1 AA asks for. The build checks the real pages.

## Open choices

- **Pricing page, signed out.** Today it tells someone with no account that the free plan is their "Current plan" and offers "Back to app". It also says "Seed Stash Starter" where the landing page says "Stash Starter".
  1. Keep it. This is what 02.7 shows.
  2. For signed-out visitors, drop "Current plan", make both buttons "Get started", and use "Stash Starter" on both pages. _Recommended._
- **July's picture.** The other 11 covers are paintings made for this shape. July's is an upright photo.
  1. Crop the photo for now, and swap it if the blog gets a painted July cover. _Recommended; July is six months away._
  2. Wait for a painted cover before launch.

## Risks / Trade-offs

- **The look changes at sign-in** until round two ships. Katy chose this order (decision 2 in the proposal).
- **The hold block could miss a state** that the test didn't cover → compare signed-in screens before and after, then delete the block in round two.
- **Card text can drift from the blog.** If a guide changes, its card text here doesn't → texts name only the crops and dates least likely to move.
- **The blog's files aren't reachable from the cloud session.** Only the December, seed life and hero pictures are already in Figma → the other covers need the session's network opened to peaceloveandcompost.com, or the files added by hand, before the build finishes.
- **A link out may cost signups.** The section sits before the form → accepted. Signups are no longer the goal.
- **Search engines may miss the blog links**, because the page draws in the browser → unchanged by this work, and noted in the proposal.
- **Rollback:** redeploy the previous version. Nothing here touches the database.
