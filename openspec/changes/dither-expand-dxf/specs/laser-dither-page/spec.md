## Outcomes

See [proposal.md](../../proposal.md) → Outcomes. This delta covers whether people searching can find Dither's pages: the home page for the look, the new page for the file format. It adds to the `laser-dither-page` specs in `image-dithering-build` and `image-dithering-material-pages`.

## ADDED Requirements

### Requirement: Each search lands on a page that answers it

Someone who searches for the look finds the home page, someone who searches for a DXF finds the converter, and Google has every page in its index.

**Fails until:** "image dithering" and "dither effect" appear in the home page's title, H1 or opening copy, and URL Inspection shows a crawl after 2026-12-07 for the home page and all five material pages.

The site SHALL use each head term naturally in the home page's title, H1 or opening copy, give the converter the same search surface as the other pages, and keep every page indexable at `dither.beckharrisdesign.com`.

#### Scenario: The home page names what people search for

- **WHEN** the home page is built
- **THEN** "image dithering", "dither effect" and "halftone generator" each appear in its title, H1 or opening copy, and the title stays within 60 characters

#### Scenario: A halftone searcher reaches halftone in one click

- **WHEN** someone arrives on the home page looking for a halftone generator
- **THEN** the opening copy mentions halftone, and one click opens the tool with Halftone selected

#### Scenario: The converter page is complete for search

- **WHEN** the site is built (with or without a base path)
- **THEN** `/jpg-to-dxf/` has its own title, description, self-canonical, one H1, valid JSON-LD and a sitemap entry, covers "png to dxf" and "image to dxf converter" in its copy, and is linked from the home page

#### Scenario: Both tools are one click away from every page

- **WHEN** someone is on any page, at any scroll position, with a mouse or a keyboard
- **THEN** a header at the top names both tools, shows which one they are in, opens the other in one click, and never covers the control that has focus

#### Scenario: Existing pages are indexed since the move

- **WHEN** URL Inspection runs on the home page and the five material pages
- **THEN** each says "URL is on Google" with a last crawl after 2026-12-07, or the README records which one isn't and why

#### Scenario: Old Dither addresses lead to the current one

- **WHEN** a visitor or crawler opens a Dither page under `labs.beckharrisdesign.com/dither/`
- **THEN** a 308 sends them to the same page at `dither.beckharrisdesign.com`
