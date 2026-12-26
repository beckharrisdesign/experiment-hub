/**
 * The picture slots on the newsletter's pages and emails. Every one is empty,
 * and the pages and emails are built to stand without them.
 *
 * Don't fill them from this repo. The florals and the logo's tulip are Canva
 * library graphics, and the repo is public (plc-newsletter-resend, tasks.md
 * 2.2). A row is one small repeating picture, 256 pixels tall on a computer
 * and 200 on a phone, or 120 in an email.
 */
export const SITE_NAME = "Peace Love & Compost";

/** Which florals stand on the footer. The mix tells the reader where they are. */
export type FloralMix = "waiting" | "in" | "trouble";

export const PAGE_ROWS: Record<FloralMix, string | null> = {
  waiting: null, // all ferns, still growing
  in: null, // violets and ferns, in bloom
  trouble: null, // yellow blooms and ferns
};

export const LOGO_MARK: string | null = null;

interface EmailPictures {
  /** The logo and blog name in one picture, 40 pixels tall. */
  header: { url: string; width: number } | null;
  waitingRow: string | null;
  bloomRow: string | null;
}

export const EMAIL_PICTURES: EmailPictures = {
  header: null,
  waitingRow: null, // confirm email: all ferns
  bloomRow: null, // weekly email: violets and ferns
};
