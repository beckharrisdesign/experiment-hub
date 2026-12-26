/**
 * Every page and email of the signup with made-up details, so they can be
 * looked at before any key or list exists. Previews and local only:
 * /plc-newsletter/states answers 404 on the live site.
 */
import type { WeeklyEmail } from "./weekly-email";
import type { WeeklyPost } from "./weekly-post";

export const samplesAllowed = (env = process.env.NEXT_PUBLIC_VERCEL_ENV) => env !== "production";

export const SAMPLE_ADDRESS = "reader@example.com";

const POST_URL = "https://peaceloveandcompost.com/";

export const SAMPLE_POST: WeeklyPost = {
  link: POST_URL,
  title: "This Week in the Garden: Central Texas, Dec 25–31",
  summary: "What to check, plant and order in the last week of the year.",
};

export const SAMPLE_WEEK: WeeklyEmail = {
  topJob: "check your greens after the freeze",
  title: "Central Texas, Dec 25–31",
  jobs: [
    { name: "Check your greens", text: "A freeze can burn leaves without killing the plant." },
    { name: "Order seed potatoes", text: "They go in the ground in February." },
    { name: "Turn the compost", text: "A dry afternoon is enough." },
  ],
  postUrl: POST_URL,
  newPosts: [{ title: "A sample post title", url: POST_URL }],
  mailingAddress: "Sample line: the mailing address goes here",
};
