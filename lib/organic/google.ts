/**
 * Read-only Google access for the organic readout (design Decisions 1–2):
 * a refresh token minted by scripts/google-readout-auth.ts, exchanged for an
 * access token each run, and plain JSON POST/GET with it. No Google SDK.
 */

export type Fetcher = typeof fetch;

export interface GoogleCredentials {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
}

/** Each variable and the vault reference `.env.local` should hold for it. */
export const READOUT_ENV = {
  GOOGLE_READOUT_CLIENT_ID: "op://BHD Labs/Google OAuth bhd-experiment-hub/client id",
  GOOGLE_READOUT_CLIENT_SECRET: "op://BHD Labs/Google OAuth bhd-experiment-hub/client secret",
  GOOGLE_READOUT_REFRESH_TOKEN: "op://BHD Labs/Google Readout API/refresh token",
} as const;

export class MissingEnvError extends Error {
  constructor(missing: Record<string, string>) {
    const keys = Object.keys(missing);
    const lines = Object.entries(missing).map(([k, ref]) => `${k}="${ref}"`);
    super(`${keys.join(", ")} not set. Add to .env.local and run under op run: ${lines.join("  ")}`);
    this.name = "MissingEnvError";
  }
}

export class GoogleApiError extends Error {
  constructor(
    readonly status: number,
    /** Google's reason (`SERVICE_DISABLED`), status (`PERMISSION_DENIED`) or OAuth error (`invalid_grant`). */
    readonly reason: string,
    message: string,
    /** For SERVICE_DISABLED: which API, e.g. `analyticsdata.googleapis.com`. */
    readonly service?: string,
  ) {
    super(message);
    this.name = "GoogleApiError";
  }
}

export function readoutCredentials(env: Record<string, string | undefined> = process.env): GoogleCredentials {
  const missing = Object.fromEntries(
    Object.entries(READOUT_ENV).filter(([key]) => !env[key]),
  );
  if (Object.keys(missing).length > 0) throw new MissingEnvError(missing);
  return {
    clientId: env.GOOGLE_READOUT_CLIENT_ID as string,
    clientSecret: env.GOOGLE_READOUT_CLIENT_SECRET as string,
    refreshToken: env.GOOGLE_READOUT_REFRESH_TOKEN as string,
  };
}

export async function accessToken(creds: GoogleCredentials, fetcher: Fetcher): Promise<string> {
  const res = await fetcher("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: creds.clientId,
      client_secret: creds.clientSecret,
      refresh_token: creds.refreshToken,
      grant_type: "refresh_token",
    }).toString(),
  });
  const json = (await res.json()) as { access_token?: string; error?: string; error_description?: string };
  if (!res.ok || !json.access_token) {
    throw new GoogleApiError(res.status, json.error ?? "token_error", json.error_description ?? "No access token returned.");
  }
  return json.access_token;
}

interface GoogleErrorBody {
  error?: {
    code?: number;
    message?: string;
    status?: string;
    details?: { reason?: string; metadata?: { service?: string } }[];
  };
}

async function toError(res: Response): Promise<GoogleApiError> {
  let body: GoogleErrorBody = {};
  try {
    body = (await res.json()) as GoogleErrorBody;
  } catch {
    // Non-JSON error page; fall through with the status alone.
  }
  const detail = body.error?.details?.find((d) => d.reason);
  return new GoogleApiError(
    res.status,
    detail?.reason ?? body.error?.status ?? `HTTP_${res.status}`,
    body.error?.message ?? res.statusText,
    detail?.metadata?.service,
  );
}

export async function googleJson<T>(
  url: string,
  token: string,
  fetcher: Fetcher,
  body?: unknown,
): Promise<T> {
  const res = await fetcher(url, {
    method: body === undefined ? "GET" : "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw await toError(res);
  return (await res.json()) as T;
}
