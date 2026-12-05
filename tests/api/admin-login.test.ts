/**
 * Signing in to /admin marks the browser as Katy's (instrument-from-day-one 3.3,
 * design D1): a readable, year-long `bhd_traffic=internal` cookie on the parent
 * domain, so every *.beckharrisdesign.com experiment labels her visits.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/admin/login/route";

const SECRET = "test-secret-abc123";

function login(url: string, secret: string) {
  const form = new FormData();
  form.set("secret", secret);
  return POST(new NextRequest(url, { method: "POST", body: form }));
}

/** The raw Set-Cookie header for one cookie, attributes and all. */
function setCookie(response: Response, name: string): string | undefined {
  return response.headers.getSetCookie().find((c) => c.startsWith(`${name}=`));
}

describe("POST /api/admin/login", () => {
  beforeEach(() => vi.stubEnv("ADMIN_SECRET", SECRET));
  afterEach(() => vi.unstubAllEnvs());

  it("marks the browser across the domain on a good sign-in", async () => {
    const response = await login("https://labs.beckharrisdesign.com/api/admin/login", SECRET);
    const cookie = setCookie(response, "bhd_traffic");

    expect(cookie).toBeDefined();
    expect(cookie).toMatch(/^bhd_traffic=internal;/);
    expect(cookie).toMatch(/Domain=\.?beckharrisdesign\.com/i);
    expect(cookie).toMatch(/Max-Age=34560000/);
    expect(cookie).toMatch(/Path=\//);
    expect(cookie).toMatch(/SameSite=lax/i);
    expect(cookie).toMatch(/Secure/);
    expect(cookie).not.toMatch(/HttpOnly/i);
  });

  it("still signs in as before", async () => {
    const response = await login("https://labs.beckharrisdesign.com/api/admin/login", SECRET);
    expect(response.headers.get("location")).toBe("https://labs.beckharrisdesign.com/admin");
    expect(setCookie(response, "hub-edit")).toMatch(/HttpOnly/i);
  });

  it("keeps the cookie on the host itself off the domain, so the browser accepts it", async () => {
    // A Domain the page isn't on is refused outright: previews and localhost
    // get a host-only cookie instead.
    const response = await login("https://experiment-abc.vercel.app/api/admin/login", SECRET);
    const cookie = setCookie(response, "bhd_traffic");
    expect(cookie).toMatch(/^bhd_traffic=internal;/);
    expect(cookie).not.toMatch(/Domain=/i);
  });

  it("sets no mark on a bad sign-in", async () => {
    const response = await login("https://labs.beckharrisdesign.com/api/admin/login", "wrong");
    expect(response.headers.get("location")).toContain("/admin/login?error=1");
    expect(setCookie(response, "bhd_traffic")).toBeUndefined();
  });
});
