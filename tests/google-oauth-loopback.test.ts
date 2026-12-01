import { describe, it, expect } from "vitest";
import { exchangeCode } from "../lib/google-oauth-loopback";

// ---------------------------------------------------------------------------
// Token exchange shared by scripts/google-ads-auth.ts and
// scripts/google-readout-auth.ts, with fetch mocked
// ---------------------------------------------------------------------------

const CLIENT = { clientId: "id.apps.googleusercontent.com", clientSecret: "secret" };

function respond(status: number, body: string) {
  const calls: { url: string; body: string }[] = [];
  const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(input), body: String(init?.body) });
    return new Response(body, { status, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
  return { fetcher, calls };
}

describe("exchangeCode", () => {
  it("returns the refresh token and sends the loopback redirect", async () => {
    const { fetcher, calls } = respond(200, JSON.stringify({ refresh_token: "1//rt", access_token: "ya29" }));
    await expect(exchangeCode("auth-code", CLIENT, fetcher)).resolves.toBe("1//rt");
    expect(calls[0].url).toBe("https://oauth2.googleapis.com/token");
    const sent = new URLSearchParams(calls[0].body);
    expect(sent.get("code")).toBe("auth-code");
    expect(sent.get("client_id")).toBe(CLIENT.clientId);
    expect(sent.get("grant_type")).toBe("authorization_code");
    expect(sent.get("redirect_uri")).toBe("http://127.0.0.1:53682/callback");
  });

  it("names Google's OAuth error", async () => {
    const { fetcher } = respond(401, JSON.stringify({ error: "invalid_client", error_description: "The OAuth client was not found." }));
    await expect(exchangeCode("c", CLIENT, fetcher)).rejects.toThrow(
      "Token exchange failed: invalid_client (The OAuth client was not found.)",
    );
  });

  it("says so when the body isn't JSON", async () => {
    const { fetcher } = respond(502, "<html>Bad Gateway</html>");
    await expect(exchangeCode("c", CLIENT, fetcher)).rejects.toThrow(
      "Token exchange failed: Google answered 502 with a body that isn't JSON",
    );
  });

  it("refuses a success with no refresh token", async () => {
    const { fetcher } = respond(200, JSON.stringify({ access_token: "ya29" }));
    await expect(exchangeCode("c", CLIENT, fetcher)).rejects.toThrow("Google returned no refresh token");
  });

  it("names a network failure", async () => {
    const fetcher = (async () => {
      throw new TypeError("fetch failed");
    }) as typeof fetch;
    await expect(exchangeCode("c", CLIENT, fetcher)).rejects.toThrow("couldn't reach Google (fetch failed)");
  });
});
