import { describe, it, expect } from "vitest";
import { checkFileBeforeUpload, checkPageCount, MAX_BYTES, MAX_PAGES } from "@/lib/landing-zone/limits";

// 1.2 A file over the limits is turned away before upload.
describe("landing-zone file limits", () => {
  it("accepts a small PDF", () => {
    expect(checkFileBeforeUpload({ name: "calendar.pdf", type: "application/pdf", size: 200_000 })).toBeNull();
  });

  it("refuses a file that isn't a PDF and says so", () => {
    const r = checkFileBeforeUpload({ name: "calendar.docx", type: "application/msword", size: 1000 });
    expect(r?.limit).toBe("type");
    expect(r?.message).toMatch(/PDF/);
  });

  it("accepts a PDF with an empty MIME type when the name ends .pdf", () => {
    expect(checkFileBeforeUpload({ name: "SCAN.PDF", type: "", size: 1000 })).toBeNull();
  });

  it("refuses a PDF over 4 MB and names the limit", () => {
    const r = checkFileBeforeUpload({ name: "big.pdf", type: "application/pdf", size: MAX_BYTES + 1 });
    expect(r?.limit).toBe("size");
    expect(r?.message).toMatch(/limit is 4 MB/);
  });

  it("refuses a PDF over 10 pages and names the count", () => {
    expect(checkPageCount(MAX_PAGES)).toBeNull();
    const r = checkPageCount(14);
    expect(r?.limit).toBe("pages");
    expect(r?.message).toMatch(/14 pages/);
    expect(r?.message).toMatch(/10/);
  });
});
