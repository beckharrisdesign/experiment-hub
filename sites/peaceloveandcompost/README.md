# peaceloveandcompost.com

Self-hosted WordPress on IONOS, Riverbank block theme, Yoast SEO. The site is
edited live in wp-admin and the Site Editor; this folder holds the only code
that runs there and isn't part of a theme or a third-party plugin.

## PLC Site Fixes plugin

[`plc-site-fixes/plc-site-fixes.php`](plc-site-fixes/plc-site-fixes.php) is the
source of the active "PLC Site Fixes" plugin. It does four things:

1. **One `<title>` tag.** Riverbank's block templates make core print a second
   `<title>` after Yoast's. The plugin removes core's while Yoast is active.
2. **Homepage lead = this month's planting guide.** The front-page template
   (Site Editor → Templates → Front Page) has a Query Loop with `queryId`
   `4242` and the class `plc-lead`. The plugin fills it with the current
   month's "What to Plant in {Month} in Central Texas" guide (site timezone),
   only on the first page, and leaves that guide out of the main grid so it
   isn't shown twice. The lead changes on the 1st with no manual step.

3. **Card images for the month guides.** Wherever a month guide is shown as
   a card (homepage lead, homepage grid, category, tag and search pages), it
   shows a version of its painted cover with "What to plant in {Month},
   Central Texas" on it. The guide's own page keeps the plain painting in its
   top banner, and wp-admin, the REST API and Yoast's social image all use the
   real featured image. The post → card image map is in
   `plc_card_image_ids()` (media 1530–1540, Jan→Dec, July skipped because it
   keeps its basil photo). The designs are on Figma page "12 Proposed — month
   thumbnails with text" in the plc-month-covers file.

4. **Analytics labels and Simple Seed clicks.** Site Kit's tag config gets
   `experiment_slug: peace-love-and-compost` and `traffic_type`: `internal`
   when signed in to WordPress, otherwise `visitor` (through Site Kit's
   `googlesitekit_gtag_opt` filter, with a `gtag('set')` fallback if that
   filter never runs). A click on any simpleseedorganizer.app link sends
   `plc_simple_seed_click` with `link_area` `tools_menu`, `closing_cta` or
   `other`. For visitors only, the same click also counts as the Google Ads
   conversion "Peace Love & Compost Simple Seed click" (action 7934385305):
   the page loads the Ads tag `AW-10904266222` and sends the conversion to
   `PLC_ADS_CONVERSION`. Signed-in visits never load the Ads tag, so Katy's
   own clicks don't count. The slug, event name and conversion must match
   [`analytics-events.json`](plc-site-fixes/analytics-events.json), which the
   hub's instrumentation collector reads. Upload both files together.

The month → post ID map is in `plc_current_month_guide_id()`. July is post
189, the retitled 2023 post at its old slug. If a guide is replaced by a new
post, update both maps.

Small PHP fixes belong here, not in Riverbank (IONOS auto-updates themes) and
not in a child theme (Site Editor customizations are tied to the `riverbank`
slug).

## Month guide navigation (synced pattern)

The "Planting guides for every month" box at the bottom of all 12 month
guides is one synced pattern: **Patterns → "Planting guides for every month"**
(`wp_block` 1441). Each guide holds only `<!-- wp:block {"ref":1441} /-->`,
so an edit to the pattern changes every guide at once.

It uses core blocks only: a Group (class `plc-month-nav`, background `ti-bg`)
with the heading and a Grid group (minimum column width 140px, so 4 seasons on
desktop and 2 on phones). Each season is a Group with a 3px top border in its
colour; each month is a linked Paragraph (class `plc-month`). There is no
current-month highlight, so the block is identical on every guide.

[`patterns/month-guide-nav.html`](patterns/month-guide-nav.html) is a copy of
the pattern's block markup. Phone sizing lives in Additional CSS (Styles →
Additional CSS), because block supports can't vary padding or font size by
screen width:

```css
@media (max-width:600px){.plc-month-nav{padding:24px 20px!important}.plc-month-nav .plc-month{font-size:18px!important}}
```

A new month guide needs no change here. If a guide's URL changes, edit the
link in the pattern and in this copy.

## Header and footer menus, and the Tools section

There are two navigation menus:

- **Primary** (`wp_navigation` 99) is the header menu: Blog, Guides,
  Projects, Gifts, a **Tools** submenu, and About.
- **Footer** (`wp_navigation` 1512) is the footer's Explore column: the same
  five links, without Tools. It exists so the Tools submenu doesn't repeat in
  Explore next to the footer's own Tools column.

Only the five shared links are kept in step by hand: a change to Blog,
Guides, Projects, Gifts or About goes in both menus. Tools is header-only.
A new tool goes in Primary's Tools submenu, never in Footer; the footer's
Tools column is part of the Footer template part and is edited there.

The Tools submenu has no URL of its own. Its one child, Simple Seed
Organizer, links to the app with
`utm_source=plc&utm_medium=referral&utm_campaign=header`. The footer's Tools
column (class `plc-tools-col`) and the gift guide entry use the same tags with
`utm_campaign=footer` and `utm_campaign=gift-guide`. An article that mentions
the app uses its own slug as the campaign. A new tool is one more child link
in the submenu.

The dropdown and phone-overlay styles live in Additional CSS between the
`/* Gardening Tools */` and `/* /Gardening Tools */` comments. Delete that
block, the submenu and the footer column to roll the section back.

## Deploying a change

Use **Plugins → Plugin File Editor** and pick PLC Site Fixes. WordPress checks
the edited file for fatal errors and rolls back if it finds one, which an
uploaded zip doesn't do. Paste the file from this folder, then update the
version number in its header.
