import { describe, expect, it } from "vitest";
import { blogUrl } from "./blog-links";

describe("blogUrl", () => {
  it("tags a landing page link with source, medium and spot", () => {
    expect(blogUrl("/", "landing")).toBe(
      "https://peaceloveandcompost.com/?utm_source=simple-seed&utm_medium=referral&utm_campaign=landing",
    );
  });

  it("tags the footer link with its own spot", () => {
    expect(blogUrl("/", "footer")).toContain("utm_campaign=footer");
  });

  it("keeps the article path", () => {
    const url = new URL(blogUrl("/how-long-do-seeds-last/", "landing"));
    expect(url.pathname).toBe("/how-long-do-seeds-last/");
    expect(url.searchParams.get("utm_source")).toBe("simple-seed");
  });
});
