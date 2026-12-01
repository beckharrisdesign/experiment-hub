/**
 * One-time OAuth consent on a loopback listener, shared by the Google Ads
 * and organic readout auth scripts (organic-readout design Decision 2).
 *
 * Prints the consent URL, exchanges the code, and prints the refresh token
 * with its exact vault destination. The token is printed for a manual paste
 * into 1Password — deliberately not passed to `op` on a command line, where
 * it would land in shell history.
 */
import http from "node:http";

const PORT = 53682;
const REDIRECT_URI = `http://127.0.0.1:${PORT}/callback`;

export interface LoopbackConsent {
  clientId: string;
  clientSecret: string;
  scopes: readonly string[];
  /** Where the token goes: vault BHD Labs, this item and field. */
  vaultItem: string;
  vaultField: string;
  /** The .env.local variable that holds the reference. */
  envVar: string;
  /** Extra lines printed before the consent URL, e.g. what the warning screen will say. */
  notes?: readonly string[];
}

export function requireEnv(key: string, hint: string): string {
  const value = process.env[key];
  if (!value) {
    console.error(`${key} is not set. ${hint}`);
    process.exit(1);
  }
  return value;
}

/**
 * Exchange an authorization code for a refresh token. Throws one readable
 * line for every failure: a network error, an OAuth error, a non-JSON body,
 * or a success with no refresh token in it.
 */
export async function exchangeCode(
  code: string,
  opts: Pick<LoopbackConsent, "clientId" | "clientSecret">,
  fetcher: typeof fetch = fetch,
): Promise<string> {
  let res: Response;
  try {
    res = await fetcher("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: opts.clientId,
        client_secret: opts.clientSecret,
        redirect_uri: REDIRECT_URI,
        grant_type: "authorization_code",
      }),
    });
  } catch (err) {
    throw new Error(`Token exchange failed: couldn't reach Google (${err instanceof Error ? err.message : String(err)})`);
  }
  let tokens: { refresh_token?: string; error?: string; error_description?: string };
  try {
    tokens = (await res.json()) as typeof tokens;
  } catch {
    throw new Error(`Token exchange failed: Google answered ${res.status} with a body that isn't JSON`);
  }
  if (!res.ok || tokens.error) {
    throw new Error(
      `Token exchange failed: ${tokens.error ?? `HTTP ${res.status}`}${tokens.error_description ? ` (${tokens.error_description})` : ""}`,
    );
  }
  if (!tokens.refresh_token) {
    throw new Error("Token exchange failed: Google returned no refresh token");
  }
  return tokens.refresh_token;
}

export function runLoopbackConsent(opts: LoopbackConsent): void {
  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", opts.clientId);
  authUrl.searchParams.set("redirect_uri", REDIRECT_URI);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", opts.scopes.join(" "));
  // offline + consent force a refresh token even when one was granted before.
  authUrl.searchParams.set("access_type", "offline");
  authUrl.searchParams.set("prompt", "consent");

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", REDIRECT_URI);
    if (url.pathname !== "/callback") {
      res.writeHead(404).end();
      return;
    }
    const error = url.searchParams.get("error");
    const code = url.searchParams.get("code");
    if (error || !code) {
      res.writeHead(400, { "Content-Type": "text/plain" });
      res.end(`Consent failed: ${error ?? "no code returned"}. Close this tab and re-run.`);
      console.error(`Consent failed: ${error ?? "no code returned"}`);
      server.close();
      process.exit(1);
    }
    let refreshToken: string;
    try {
      refreshToken = await exchangeCode(code, opts);
    } catch (err) {
      res.writeHead(500, { "Content-Type": "text/plain" });
      res.end("Token exchange failed — see the terminal.");
      console.error(err instanceof Error ? err.message : String(err));
      server.close();
      process.exit(1);
    }
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("Consent complete — refresh token is in the terminal. You can close this tab.");
    console.log("\n──────────────────────────────────────────────────────");
    console.log("Refresh token minted. Store it in 1Password now:");
    console.log("  vault:  BHD Labs");
    console.log(`  item:   "${opts.vaultItem}"`);
    console.log(`  field:  ${opts.vaultField}`);
    console.log("\nPaste this value into that field (1Password app, not the CLI,");
    console.log("so it never touches shell history):\n");
    console.log(refreshToken);
    console.log("\nThen .env.local gets the reference, never the literal:");
    console.log(`  ${opts.envVar}="op://BHD Labs/${opts.vaultItem}/${opts.vaultField}"`);
    console.log("──────────────────────────────────────────────────────\n");
    server.close();
  });

  server.listen(PORT, "127.0.0.1", () => {
    for (const note of opts.notes ?? []) console.log(note);
    console.log("Open this URL in your browser and approve access:\n");
    console.log(authUrl.toString());
    console.log(`\nListening on ${REDIRECT_URI} for the redirect …`);
  });
}
