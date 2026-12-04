import { describe, it, expect } from "vitest";
import {
  checkFileBeforeUpload,
  checkPageCount,
  checkText,
  classifyFile,
  MAX_BYTES,
  MAX_PAGES,
  sniff,
} from "@/lib/landing-zone/limits";

// 1.7 A file over the limits is turned away before upload.
describe("landing-zone upload limits", () => {
  it("accepts a small PDF", () => {
    expect(checkFileBeforeUpload({ name: "calendar.pdf", type: "application/pdf", size: 200_000 })).toBeNull();
  });

  it("refuses a file that isn't a PDF or image and says what is accepted", () => {
    const r = checkFileBeforeUpload({ name: "calendar.docx", type: "application/msword", size: 1000 });
    expect(r?.limit).toBe("type");
    expect(r?.message).toMatch(/PDF, PNG, JPEG or WebP/);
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

  // 1.2, 1.6 Screenshots and photos are accepted, whatever their size: they're shrunk.
  it("accepts PNG, JPEG and WebP images of any size", () => {
    for (const type of ["image/png", "image/jpeg", "image/webp"]) {
      expect(checkFileBeforeUpload({ name: "shot", type, size: MAX_BYTES * 3 })).toBeNull();
    }
    expect(checkFileBeforeUpload({ name: "IMG_1.JPG", type: "", size: 10 })).toBeNull();
  });

  it("refuses HEIC with a way round it (D6)", () => {
    for (const file of [
      { name: "IMG_4471.HEIC", type: "", size: 10 },
      { name: "photo", type: "image/heic", size: 10 },
      { name: "photo.heif", type: "image/heif", size: 10 },
    ]) {
      const r = checkFileBeforeUpload(file);
      expect(r?.limit).toBe("type");
      expect(r?.message).toMatch(/HEIC/);
      expect(r?.message).toMatch(/JPEG/);
    }
  });

  it("refuses an image type the model can't take", () => {
    expect(checkFileBeforeUpload({ name: "anim.gif", type: "image/gif", size: 10 })?.limit).toBe("type");
  });

  it("classifies files by type, then name", () => {
    expect(classifyFile({ name: "a.pdf", type: "application/pdf" })).toBe("pdf");
    expect(classifyFile({ name: "image.png", type: "image/png" })).toBe("image");
    expect(classifyFile({ name: "x.heic", type: "" })).toBe("heic");
    expect(classifyFile({ name: "notes.txt", type: "text/plain" })).toBe("other");
  });

  it("refuses pasted text over 20,000 characters, and empty text", () => {
    expect(checkText("Picture day Oct 3")).toBeNull();
    expect(checkText("x".repeat(20_000))).toBeNull();
    const long = checkText("x".repeat(31_200));
    expect(long?.limit).toBe("length");
    expect(long?.message).toMatch(/31,200 characters/);
    expect(long?.message).toMatch(/20,000/);
    expect(checkText("   ")?.limit).toBe("length");
  });

  it("knows PDF, PNG, JPEG and WebP by their first bytes", () => {
    const bytes = (...parts: Array<string | number[]>) =>
      Uint8Array.from(parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)));
    expect(sniff(bytes("%PDF-1.7"))).toBe("pdf");
    expect(sniff(bytes([0x89], "PNG", [0x0d, 0x0a, 0x1a, 0x0a]))).toBe("png");
    expect(sniff(bytes([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpeg");
    expect(sniff(bytes("RIFF", [0, 0, 0, 0], "WEBPVP8 "))).toBe("webp");
    expect(sniff(bytes("GIF89a"))).toBeNull();
  });
});
