/**
 * The weekly email (plc-newsletter-resend 4.14; Figma page 02.3, "5 Weekly
 * email"). The parts are fixed and the words change each week. Claude fills it
 * and leaves it in Resend as a draft; Katy reads it, tests it and presses Send
 * (docs/plc-weekly-email.md). Nothing here sends.
 */
import { EMAIL_PICTURES } from "./brand";
import { BLOG_ORIGIN } from "./config";
import { button, emailFrame, escapeHtml as e, textLink, type } from "./email-frame";

export interface WeeklyEmail {
  /** That week's most useful job, in a few words: "check your greens after the freeze". */
  topJob: string;
  /** "Central Texas, Dec 25–31" */
  title: string;
  /** Up to three: a bold name and a sentence. */
  jobs: { name: string; text: string }[];
  /** This week's post, already live. */
  postUrl: string;
  /** Posts since the last email. Leaves the section out when there are none. */
  newPosts: { title: string; url: string }[];
  /** The address Katy chose for the bottom of every newsletter. */
  mailingAddress: string;
}

/** Resend swaps this for each reader's own one-tap link when a newsletter goes out. */
const UNSUBSCRIBE = "{{{RESEND_UNSUBSCRIBE_URL}}}";
const WHY = "You signed up for this at peaceloveandcompost.com.";

/** What stops a draft from being made, in words for Katy. Empty when it's ready. */
export function weeklyEmailProblems(email: WeeklyEmail): string[] {
  const problems: string[] = [];
  const address = email.mailingAddress.trim();
  if (!address || address.includes("[")) {
    problems.push("No mailing address has been chosen. The law asks for one on every newsletter, and which one is Katy's choice.");
  }
  if (!email.topJob.trim() || !email.title.trim()) problems.push("The subject or the title is empty.");
  if (email.jobs.length < 1 || email.jobs.length > 3) problems.push("It needs one to three jobs.");
  if (email.jobs.some((job) => !job.name.trim() || !job.text.trim())) problems.push("A job is missing its name or its sentence.");
  for (const url of [email.postUrl, ...email.newPosts.map((post) => post.url)]) {
    if (!URL.canParse(url) || new URL(url).origin !== BLOG_ORIGIN) problems.push(`Not a page on the blog: ${url || "(empty)"}`);
  }
  return problems;
}

export function weeklyEmail(email: WeeklyEmail): { subject: string; html: string; text: string } {
  const problems = weeklyEmailProblems(email);
  if (problems.length > 0) throw new Error(problems.join("\n"));

  const subject = `This week in the garden: ${email.topJob.trim()}`;
  const sentence = (name: string) => (/[.!?]$/.test(name) ? name : `${name}.`);
  const html = emailFrame({
    subject,
    florals: EMAIL_PICTURES.bloomRow,
    body: [
      type("body", "This week in the garden", { bold: true }),
      type("h1", e(email.title), { above: 8 }),
      ...email.jobs.map((job, i) =>
        type("body", `<strong>${e(sentence(job.name))}</strong> ${e(job.text)}`, { above: i === 0 ? 24 : 16 }),
      ),
      button(email.postUrl, "Read the full list"),
      ...(email.newPosts.length > 0
        ? [
            type("h2", "New on the blog", { above: 32 }),
            ...email.newPosts.map((post) => type("body", textLink(post.url, post.title), { above: 8 })),
          ]
        : []),
      type("body", "Katy", { above: 24 }),
    ],
    footer: [
      type("small", e(WHY), { onBlack: true }),
      type("small", e(email.mailingAddress.trim()), { above: 8, onBlack: true }),
      type("small", `<a href="${UNSUBSCRIBE}" style="color:#ffffff;text-decoration:underline;">Unsubscribe</a>`, { above: 8, onBlack: true }),
    ],
  });

  const text = [
    `This week in the garden\n${email.title}`,
    ...email.jobs.map((job) => `${sentence(job.name)} ${job.text}`),
    `Read the full list:\n${email.postUrl}`,
    ...(email.newPosts.length > 0
      ? [["New on the blog", ...email.newPosts.map((post) => `${post.title}\n${post.url}`)].join("\n\n")]
      : []),
    "Katy",
    `${WHY}\n${email.mailingAddress.trim()}\nUnsubscribe: ${UNSUBSCRIBE}`,
  ].join("\n\n");
  return { subject, html, text };
}
