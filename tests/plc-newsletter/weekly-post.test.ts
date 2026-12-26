// @vitest-environment node
/** The "Read this week's post" link (plc-newsletter-resend 4.11; design decision 7). */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { newestWeeklyPost, weeklyPost } from "@/lib/plc-newsletter/weekly-post";

const item = (title: string, link: string, ...categories: string[]) =>
  `<item><title>${title}</title><link>${link}</link><description><![CDATA[<p>What to do in a Central Texas garden from Friday Dec 25 to Thursday Dec 31.</p> <p>The post <a href="x">appeared first</a>.</p>]]></description>${categories.map((c) => `<category><![CDATA[${c}]]></category>`).join("")}</item>`;
const feed = (...items: string[]) =>
  `<rss><channel><title>Peace Love &amp; Compost</title><link>https://peaceloveandcompost.com</link>${items.join("\n")}</channel></rss>`;

const WEEKLY = "https://peaceloveandcompost.com/this-week-in-the-garden-dec-25-2026/";
const TITLE = "This Week in the Garden: Central Texas, Dec 25&#8211;31, 2026";
const POST = {
  link: WEEKLY,
  title: "Central Texas, Dec 25–31",
  summary: "What to do in a Central Texas garden from Friday Dec 25 to Thursday Dec 31.",
};

describe("newestWeeklyPost", () => {
  it("skips newer posts that aren't the weekly one", () => {
    const xml = feed(
      item("How I Label Seedlings", "https://peaceloveandcompost.com/how-i-label-seedlings/", "Gardening"),
      item(TITLE, WEEKLY, "Gardening", "This week in the garden"),
      item("This Week in the Garden: Dec 18", "https://peaceloveandcompost.com/older/", "This week in the garden"),
    );
    expect(newestWeeklyPost(xml)).toEqual(POST);
  });

  it("reads titles and summaries as plain text, whatever is in them", () => {
    const odd = newestWeeklyPost(feed(item("Beans &amp; &lt;b&gt;peas&lt;/b&gt;", WEEKLY, "This week in the garden")));
    expect(odd?.title).toBe("Beans & <b>peas</b>");
    expect(odd?.summary).not.toMatch(/[<>]/);
  });

  it("only ever links to the blog itself", () => {
    for (const link of ["https://example.com/x/", "http://peaceloveandcompost.com/x/", "javascript:alert(1)", ""]) {
      expect(newestWeeklyPost(feed(item("x", link, "This week in the garden"))), link).toBeNull();
    }
    expect(newestWeeklyPost("<html>Down for maintenance</html>")).toBeNull();
  });
});

describe("weeklyPost", () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("reads the public feed, kept for an hour", async () => {
    fetchMock.mockResolvedValue(new Response(feed(item(TITLE, WEEKLY, "This week in the garden"))));
    expect(await weeklyPost()).toEqual(POST);
    expect(fetchMock.mock.calls[0][0]).toBe("https://peaceloveandcompost.com/feed/");
    expect(fetchMock.mock.calls[0][1].next).toEqual({ revalidate: 3600 });
  });

  it("gives nothing, so the page links to the blog itself, when the blog can't be reached", async () => {
    fetchMock.mockRejectedValueOnce(new Error("down"));
    expect(await weeklyPost()).toBeNull();
    fetchMock.mockResolvedValueOnce(new Response("nope", { status: 503 }));
    expect(await weeklyPost()).toBeNull();
  });
});
