# peaceloveandcompost.com

Self-hosted WordPress on IONOS, Riverbank block theme, Yoast SEO. The site is
edited live in wp-admin and the Site Editor; this folder holds the only code
that runs there and isn't part of a theme or a third-party plugin.

## PLC Site Fixes plugin

[`plc-site-fixes/plc-site-fixes.php`](plc-site-fixes/plc-site-fixes.php) is the
source of the active "PLC Site Fixes" plugin. It does two things:

1. **One `<title>` tag.** Riverbank's block templates make core print a second
   `<title>` after Yoast's. The plugin removes core's while Yoast is active.
2. **Homepage lead = this month's planting guide.** The front-page template
   (Site Editor → Templates → Front Page) has a Query Loop with `queryId`
   `4242` and the class `plc-lead`. The plugin fills it with the current
   month's "What to Plant in {Month} in Central Texas" guide (site timezone),
   only on the first page, and leaves that guide out of the main grid so it
   isn't shown twice. The lead changes on the 1st with no manual step.

The month → post ID map is in `plc_current_month_guide_id()`. July is post
189, the retitled 2023 post at its old slug. If a guide is replaced by a new
post, update the map.

Small PHP fixes belong here, not in Riverbank (IONOS auto-updates themes) and
not in a child theme (Site Editor customizations are tied to the `riverbank`
slug).

## Deploying a change

Use **Plugins → Plugin File Editor** and pick PLC Site Fixes. WordPress checks
the edited file for fatal errors and rolls back if it finds one, which an
uploaded zip doesn't do. Paste the file from this folder, then update the
version number in its header.
