// @vitest-environment node
/** The two emails (plc-newsletter-resend 4.10 and 4.14). */
import { describe, expect, it } from "vitest";
import { confirmEmail } from "@/lib/plc-newsletter/confirm-email";
import { weeklyEmail, weeklyEmailProblems, type WeeklyEmail } from "@/lib/plc-newsletter/weekly-email";

const LINK = "https://news.peaceloveandcompost.com/c/abc";
const WEEK: WeeklyEmail = {
  topJob: "check your greens after the freeze",
  title: "Central Texas, Dec 25–31",
  jobs: [
    { name: "Check your greens", text: "A freeze can burn leaves without killing them." },
    { name: "Order seed potatoes", text: "Shop now for February planting." },
  ],
  postUrl: "https://peaceloveandcompost.com/this-week-in-the-garden-dec-25-2026/",
  newPosts: [{ title: "How to Run a Plant Sale", url: "https://peaceloveandcompost.com/how-to-run-a-plant-sale/" }],
  mailingAddress: "PO Box 1, Austin TX",
};
/** What a reader sees, with the markup gone. */
const words = (html: string) =>
  html.replace(/<title>.*?<\/title>/, "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();

describe("the confirm email", () => {
  const { subject, html, text } = confirmEmail(LINK);

  it("says exactly the approved words, in both versions", () => {
    expect(subject).toBe("One tap to get my garden emails");
    expect(words(html)).toBe(
      "Peace Love & Compost One tap and you’re in You asked for new posts from Peace Love & Compost. Tap the button and I’ll email you about once a week with what to do in the garden, plus any new posts. Yes, sign me up The button works for 7 days. If you didn’t ask for this, ignore this email and you won’t be added. Katy Central Texas vegetable gardening, month by month. Questions? Just reply. It comes to me.",
    );
    expect(text).toContain(`Yes, sign me up:\n${LINK}`);
  });

  it("works with pictures off: no picture is needed, and the button is a real link", () => {
    expect(html).not.toMatch(/<img|url\(/);
    expect(html).toContain(`<a href="${LINK}"`);
  });

  it("stays well under the size where Gmail cuts an email short", () => {
    expect(Buffer.byteLength(html)).toBeLessThan(20_000);
  });
});

describe("the weekly email", () => {
  it("has a subject, the jobs, the post, the new posts, an address and a way out", () => {
    const { subject, html, text } = weeklyEmail(WEEK);
    expect(subject).toBe("This week in the garden: check your greens after the freeze");
    for (const part of [words(html), text]) {
      for (const bit of ["Central Texas, Dec 25–31", "Check your greens. A freeze can", "How to Run a Plant Sale", "PO Box 1, Austin TX", "Unsubscribe"]) {
        expect(part).toContain(bit);
      }
    }
    for (const part of [html, text]) {
      expect(part).toContain("{{{RESEND_UNSUBSCRIBE_URL}}}");
      expect(part).toContain(WEEK.postUrl);
    }
  });

  it("leaves out New on the blog in a week without new posts", () => {
    expect(weeklyEmail({ ...WEEK, newPosts: [] }).html).not.toContain("New on the blog");
  });

  it("won't be made without a mailing address, and never suggests one", () => {
    for (const mailingAddress of ["", "  ", "[Mailing address you choose]"]) {
      const week = { ...WEEK, mailingAddress };
      expect(weeklyEmailProblems(week).join()).toContain("Katy's choice");
      expect(() => weeklyEmail(week)).toThrow();
    }
  });

  it("won't be made with a dead end or a link off the blog", () => {
    for (const postUrl of ["", "not a link", "https://example.com/x", "http://peaceloveandcompost.com/x"]) {
      expect(weeklyEmailProblems({ ...WEEK, postUrl }), postUrl).not.toEqual([]);
    }
    expect(weeklyEmailProblems({ ...WEEK, jobs: [] })).not.toEqual([]);
  });

  it("shows markup in a title as plain text", () => {
    expect(weeklyEmail({ ...WEEK, title: '<img src=x onerror="a">' }).html).not.toContain("<img");
  });
});
