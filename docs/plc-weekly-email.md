# Peace Love & Compost: the weekly email

Katy asks for it once Thursday's post is live. Claude makes a draft in Resend. **Only Katy sends it.** Plan: `openspec/changes/plc-newsletter-resend`.

## What Claude does

1. **Check the post is live.** Open this week's "This week in the garden" post, signed out. If it isn't live, say so and stop: no draft with a dead link.
2. **Check there's a mailing address.** Every newsletter needs one at the bottom. If Katy hasn't chosen one, ask, and stop. Never use or suggest Katy's home.
3. **Pick the words from the post.** One to three jobs, each a short name and one sentence, in Katy's words. The subject is "This week in the garden:" and the most useful job. Add nothing the post doesn't say.
4. **List other new posts** since the last newsletter in Resend.
5. **Build it:** put the words in a JSON file and run `pnpm tsx scripts/plc-weekly-email.ts week.json out/`. It refuses an email with a missing address or a link that isn't on the blog.
6. **Make the draft in Resend:** the "Peace Love & Compost" list, from "Katy at Peace Love & Compost", replies to the blog's hello@ address, with that subject, HTML and plain text. Never send or schedule it.
7. **Give Katy the link to the draft.**

## What Katy does

1. Read it and change anything.
2. Send a test to herself.
3. Press **Send**.

## The words file

```json
{
  "topJob": "check your greens after the freeze",
  "title": "Central Texas, Dec 25–31",
  "jobs": [{ "name": "Check your greens", "text": "A freeze can burn leaves without killing them." }],
  "postUrl": "https://peaceloveandcompost.com/this-week-in-the-garden-dec-25-2026/",
  "newPosts": [{ "title": "How I Label Seedlings", "url": "https://peaceloveandcompost.com/how-i-label-seedlings/" }],
  "mailingAddress": ""
}
```
