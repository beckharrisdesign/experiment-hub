/**
 * The hub's one email sender, through Resend (server-only).
 *
 * Etsy Listing Kit and the executive-function assessment each carried their
 * own copy of this until 2026-12-01. Each experiment still owns its sender
 * address, reply-to and templates; this only does the sending.
 *
 * Never throws: every failure comes back as a result the caller can store or
 * log. Without RESEND_API_KEY it sends nothing and says what it would have
 * sent, so local development and tests need no provider.
 */

export interface EmailResult {
  sent: boolean;
  id: string | null;
  reason?: string;
  /** Resend's name for the failure, e.g. "daily_quota_exceeded". Private sends only. */
  error?: string;
}

/**
 * For mail to people who aren't customers yet, such as a newsletter signup.
 * It sends with that experiment's own key, never the shared one, and no
 * address reaches a log or a result: Resend's error text can repeat it.
 */
export interface PrivateSend {
  /** The experiment's own Resend key. Empty or missing sends nothing. */
  key: string | undefined;
  /** Resend refuses a second send with the same mark for 24 hours. */
  onceKey: string;
}

export interface EmailMessage {
  /** Short tag for log lines, e.g. "elk" or "efa". */
  label: string;
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  /** Extra email headers, e.g. { "X-Experiment-Id": "etsy-listing-kit" }. */
  headers?: Record<string, string>;
  /** Set for a private send. See PrivateSend. */
  private?: PrivateSend;
}

export const RESEND_API = "https://api.resend.com";

export async function sendEmail(message: EmailMessage): Promise<EmailResult> {
  const only = message.private;
  const key = only ? only.key : process.env.RESEND_API_KEY;
  if (!key) {
    console.log(
      `[${message.label} email] no provider configured — would send "${message.subject}"${only ? "" : ` to ${message.to}`}`,
    );
    return { sent: false, id: null, reason: "no-provider" };
  }
  try {
    const res = await fetch(`${RESEND_API}/emails`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        ...(only ? { "Idempotency-Key": only.onceKey } : {}),
      },
      body: JSON.stringify({
        from: message.from,
        to: [message.to],
        ...(message.replyTo ? { reply_to: message.replyTo } : {}),
        subject: message.subject,
        html: message.html,
        text: message.text,
        ...(message.headers ? { headers: message.headers } : {}),
      }),
    });
    if (!res.ok && only) {
      const { name } = (await res.json().catch(() => ({}))) as { name?: unknown };
      const error = typeof name === "string" && /^[a-z_]{1,60}$/.test(name) ? name : "unknown";
      return { sent: false, id: null, reason: `provider ${res.status}: ${error}`, error };
    }
    if (!res.ok) {
      const body = await res.text();
      return { sent: false, id: null, reason: `provider ${res.status}: ${body.slice(0, 140)}` };
    }
    const json = await res.json();
    return { sent: true, id: json.id ?? null };
  } catch (err) {
    if (only) return { sent: false, id: null, reason: "send failed", error: "unreachable" };
    return { sent: false, id: null, reason: err instanceof Error ? err.message : "send failed" };
  }
}
