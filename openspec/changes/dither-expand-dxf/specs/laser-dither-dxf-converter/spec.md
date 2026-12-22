## Outcomes

See [proposal.md](../../proposal.md) → Outcomes. This capability is the page at `/jpg-to-dxf/`: someone with a photo or logo gets a DXF their machine accepts, at the right size, without uploading it. Not doing: SVG to DXF, PNG to SVG, stencils, accounts or batch.

## ADDED Requirements

### Requirement: Turn a JPG or PNG into a DXF by eye

Someone drops an image, sees the outlines that will be cut or engraved, adjusts them until they look right, and downloads the DXF.

**Fails until:** `/jpg-to-dxf/` exists, and a DXF made there from a test logo opens in LightBurn and xTool Creative Space with the outlines the preview showed.

The page SHALL trace a JPG or PNG into vector outlines in the browser, preview exactly the outlines the file will hold, and download them as a DXF.

#### Scenario: A logo becomes a DXF

- **WHEN** a person drops a JPG or PNG logo on `/jpg-to-dxf/` and presses Download
- **THEN** they get a `.dxf` file whose outlines match the preview, with inner shapes such as the hole in an "O" kept

#### Scenario: Adjusting the trace updates the preview

- **WHEN** the person changes how dark a pixel must be to count as part of the shape
- **THEN** the outlines in the preview change to match, and the download uses the new outlines

#### Scenario: An image with nothing to trace says so

- **WHEN** the image gives no outlines, for example a blank or evenly coloured picture
- **THEN** the page says it found no shapes and what to try next, and Download stays off

#### Scenario: The converter works without a mouse

- **WHEN** a person uses only the keyboard, or axe runs before and after an image is loaded
- **THEN** they can add an image, adjust the trace, set the size and download, and axe reports zero violations

### Requirement: The DXF opens at the size that was set

The size someone sets is the size their machine software shows, so nothing arrives 25 times too big or too small.

**Fails until:** a DXF set to 100 mm wide measures 100 mm in LightBurn and xTool Creative Space, and one set to 4 in measures 4 in.

The page SHALL ask for mm or inches and a width, show the finished size in both units before download, and write the DXF's coordinates and its unit label in the chosen unit.

#### Scenario: The file measures what was set, in mm or inches

- **WHEN** a person sets a width of 100 mm, or of 4 in, and downloads
- **THEN** the outlines in the DXF span exactly that width, the height keeps the image's proportions, and the file's unit label matches the chosen unit

#### Scenario: Switching units keeps the real size

- **WHEN** a person with a width of 25.4 mm switches to inches
- **THEN** the width reads 1 in, and the finished size doesn't change

#### Scenario: A size that looks like a unit mix-up is flagged before download

- **WHEN** the finished size is far larger or smaller than a hobby laser's work area
- **THEN** the page shows the size in both units and asks whether the other unit was meant, and the person can still download

### Requirement: The image stays on the device

The page says in one line that nothing is uploaded, and that's true.

**Fails until:** the privacy test covers `/jpg-to-dxf/` and sees no request carrying image or outline data from upload to download.

The page SHALL make no network request carrying the image, its file name or its outlines, and a download SHALL send only `dxf_downloaded` with the chosen unit.

#### Scenario: No image data leaves the device during a DXF export

- **WHEN** a person adds an image, traces it and downloads the DXF
- **THEN** no request carries the image, its name or its outlines, and the page shows one line saying nothing is uploaded

#### Scenario: A DXF download is counted

- **WHEN** a visitor downloads a DXF on production
- **THEN** one `dxf_downloaded` event with the unit reaches Labs and Dither's own property, with `experiment_slug: image-dithering`
