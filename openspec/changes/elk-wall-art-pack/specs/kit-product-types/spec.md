# Spec: kit-product-types

## Outcomes

See [proposal.md](../../proposal.md#outcomes). In short: a seller picks Embroidery or Wall art &
printables, and the six images, how the design is placed in them, and the order record all
follow that choice. Embroidery output doesn't change.

This spec covers the upload path only. On that path it replaces `elk-listing-evaluation`'s rule
that no kit copy may name embroidery: Embroidery is now one of two named types.

## ADDED Requirements

### Requirement: The seller chooses a product type before uploading

The upload area asks "What are you selling?" and waits for an answer, unless the link already
gave one.

**Fails until:** the landing page renders the type choice above the upload, the upload control is
disabled with no type, and `?type=wall-art` or `?type=embroidery` preselects that type.

The upload SHALL accept a file only once a product type is set.

#### Scenario: Seller picks a type

- **WHEN** a seller opens the landing page with no `type` in the link and picks a type
- **THEN** that type shows as selected, the upload control becomes enabled, and its hint names
  what that type accepts

#### Scenario: Link preselects a type

- **WHEN** a seller opens the landing page with `?type=wall-art`
- **THEN** Wall art & printables is already selected and the upload control is enabled

#### Scenario: Upload waits for a type

- **WHEN** no type is set and a seller tries to upload
- **THEN** no file is taken, and the page asks them to choose what they're selling first

### Requirement: A wall-art print is placed whole

A print keeps its shape and its edges in every scene: nothing is trimmed, cropped, stretched or
knocked out.

**Fails until:** the generator reports where it placed the print in each scene, and the tests
below pass for print files at 2:3, 3:4, 4:5, 11:14 and 1:√2 in portrait and landscape, plus
1:1.

The placed print's width-to-height ratio SHALL be within 1% of the uploaded file's.

#### Scenario: Print keeps its shape

- **WHEN** a wall-art pack is generated from a test print at any of the ratios above
- **THEN** in every scene the placed print's ratio is within 1% of the file's, and its whole
  area is visible

#### Scenario: White border stays white

- **WHEN** the test print has a white border inside the file
- **THEN** that border is still in the placed print, at its original width relative to the
  print, and is not made transparent

### Requirement: A wall-art seller picks a vibe

Wall-art scenes come in a few room styles ("vibes"), such as dark academia or a woodsy
apothecary. The seller picks one, and all the photo scenes in their pack use it, so the pack
looks like one shop. *(Added 2026-12-03, Katy: "Seller picks".)*

**Fails until:** each launch vibe has its full template set, the vibe choice shows once Wall art
& printables is selected, `elk_orders` stores the vibe, and fulfillment renders the stored vibe.

The pack's photo scenes SHALL all use the vibe the seller picked, and a paid order SHALL be
fulfilled in the vibe stored on it.

#### Scenario: Seller switches vibe after a preview

- **WHEN** a seller with a wall-art preview showing picks a different vibe
- **THEN** the preview re-renders from the file already held, every photo scene in the new vibe,
  without asking for the file again

#### Scenario: Order keeps its vibe

- **WHEN** a seller checks out a wall-art preview in a vibe
- **THEN** the order row stores that vibe, and the result page and zip show that vibe's scenes

#### Scenario: Unknown vibe is refused

- **WHEN** a wall-art preview or checkout request carries a vibe that isn't a launch vibe
- **THEN** it is refused with a plain error and no order is created

### Requirement: The wall-art pack is six scenes

A wall-art seller gets six 2000px images: framed on a wall, in a room, a close-up of the frame
corner, a size guide, the print on paper on a desk, and a "digital download, no frame or print
shipped" card.

**Fails until:** `generatePack` with type `wall-art` returns those six images, each 2000px
square, under 1 MB, in clean and watermarked versions.

#### Scenario: Seller previews the wall-art pack

- **WHEN** a seller with Wall art & printables selected uploads a valid print file
- **THEN** six watermarked images are shown, labelled with the six wall-art scene names, with
  the price and what they receive stated

#### Scenario: Buyer gets six clean wall-art images

- **WHEN** a wall-art order is paid and fulfilled
- **THEN** the result page and the zip hold the six clean wall-art images and no hoop images

### Requirement: The product type travels with the order

From preview to download, every step knows which type it is building, and reads it from the
order rather than guessing.

**Fails until:** the preview and checkout routes require a known type, a migration adds
`elk_orders.product_type`, and fulfillment, the order route and the download route read the
type from the order row.

Preview and checkout SHALL refuse a missing or unknown product type.

#### Scenario: Order records its type

- **WHEN** a seller checks out from a preview
- **THEN** the new `elk_orders` row stores that preview's product type, and the paid order is
  fulfilled, shown and zipped as that type

#### Scenario: Unknown type is refused

- **WHEN** a preview or checkout request carries no type, or a type that isn't Embroidery or
  Wall art & printables
- **THEN** it is refused with a plain error and no order is created

### Requirement: Embroidery output doesn't change

An embroidery seller gets exactly the six hoop images they got before this change.

**Fails until:** reference images for 3 test designs × 6 hoop scenes are saved before the
generator changes, and a test compares new output against them.

#### Scenario: Embroidery images match their references

- **WHEN** the embroidery pack is generated from each of the 3 test designs
- **THEN** each of the 18 images matches its saved reference within a mean pixel difference of
  1, with no more than 0.1% of its pixels changed by more than 8 levels, on the pinned `sharp`
  version
