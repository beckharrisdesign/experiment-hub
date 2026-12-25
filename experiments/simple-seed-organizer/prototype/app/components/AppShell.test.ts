import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "./AppShell";

const { auth, path } = vi.hoisted(() => ({
  auth: { user: null as { id: string } | null, loading: false },
  path: { current: "/" },
}));

vi.mock("@/lib/auth-context", () => ({ useAuth: () => auth }));
vi.mock("next/navigation", () => ({ usePathname: () => path.current }));
vi.mock("@/components/Header", () => ({
  Header: () => createElement("header", { "data-testid": "app-header" }),
}));
vi.mock("@/components/AppToaster", () => ({ AppToaster: () => null }));

function render(pathname = "/", { signedIn = false, loading = false } = {}) {
  path.current = pathname;
  auth.user = signedIn ? { id: "user-1" } : null;
  auth.loading = loading;
  return renderToStaticMarkup(
    createElement(AppShell, null, createElement("p", null, "page")),
  );
}

const PLC = '<div data-brand="plc"';
const SHARED = [
  "/pricing",
  "/login",
  "/forgot-password",
  "/reset-password",
  "/privacy",
  "/terms",
];

beforeEach(() => {
  auth.user = null;
  auth.loading = false;
});

// ---------------------------------------------------------------------------
// Footer
// ---------------------------------------------------------------------------

describe("AppShell footer", () => {
  it("shows Privacy, Terms, Contact and the blog to signed-out visitors", () => {
    const html = render();
    expect(html).toContain('href="/privacy"');
    expect(html).toContain('href="/terms"');
    expect(html).toContain('href="mailto:katy@beckharrisdesign.com"');
    expect(html).toContain("utm_campaign=footer");
  });

  it("stays away while the session loads and once signed in", () => {
    expect(render("/", { loading: true })).not.toContain("<footer");
    expect(render("/", { signedIn: true })).not.toContain("<footer");
  });
});

// ---------------------------------------------------------------------------
// Which look each page gets
// ---------------------------------------------------------------------------

describe("AppShell look", () => {
  it.each(SHARED)("%s has the blog's look signed out and signed in", (p) => {
    for (const signedIn of [false, true]) {
      const html = render(p, { signedIn });
      expect(html.startsWith(PLC)).toBe(true);
      expect(html).toContain("by Peace Love &amp; Compost");
      expect(html).not.toContain('data-testid="app-header"');
    }
  });

  it("gives / the blog's look signed out and while loading", () => {
    expect(render("/").startsWith(PLC)).toBe(true);
    expect(render("/", { loading: true }).startsWith(PLC)).toBe(true);
  });

  it.each(["/", "/add", "/import", "/profile", "/seeds/1"])(
    "%s keeps the current look signed in",
    (p) => {
      const html = render(p, { signedIn: true });
      expect(html.startsWith(PLC)).toBe(false);
      expect(html).toContain('data-testid="app-header"');
    },
  );

  it("offers Profile instead of Login to someone signed in", () => {
    const html = render("/pricing", { signedIn: true });
    expect(html).toContain('href="/profile"');
    expect(html).not.toContain('href="/login"');
  });

  it("points the section links at the landing page from anywhere", () => {
    const html = render("/privacy");
    for (const id of ["features", "pricing", "signup"]) {
      expect(html).toContain(`href="/#${id}"`);
    }
  });
});
