/**
 * Turns one week's words into the finished weekly email, ready to paste into a
 * Resend draft (docs/plc-weekly-email.md). It sends nothing.
 *
 *   pnpm tsx scripts/plc-weekly-email.ts week.json out/
 *
 * `week.json` is a WeeklyEmail (lib/plc-newsletter/weekly-email.ts). Writes
 * subject.txt, email.html and email.txt, or says what's missing and writes none.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { weeklyEmail, weeklyEmailProblems, type WeeklyEmail } from "../lib/plc-newsletter/weekly-email";

const [from, to] = process.argv.slice(2);
if (!from || !to) {
  console.error("Usage: pnpm tsx scripts/plc-weekly-email.ts <week.json> <folder>");
  process.exit(2);
}
const week = JSON.parse(readFileSync(from, "utf8")) as WeeklyEmail;
const problems = weeklyEmailProblems(week);
if (problems.length > 0) {
  console.error(`No email made:\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
const { subject, html, text } = weeklyEmail(week);
mkdirSync(to, { recursive: true });
writeFileSync(join(to, "subject.txt"), `${subject}\n`);
writeFileSync(join(to, "email.html"), html);
writeFileSync(join(to, "email.txt"), text);
console.log(`Wrote the draft for "${subject}" to ${to}`);
