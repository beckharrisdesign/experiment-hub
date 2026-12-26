/** The list of every step is for previews, never the live site. */
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import StatesPage from "@/app/plc-newsletter/states/page";
import { GET } from "@/app/plc-newsletter/states/email/route";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("404");
  },
}));

const show = (state?: string) => StatesPage({ searchParams: Promise.resolve({ show: state }) });
const email = (which: string) => GET(new NextRequest(`https://preview.example/plc-newsletter/states/email?show=${which}`));

describe("every step of the signup", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("isn't on the live site", async () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    await expect(show()).rejects.toThrow("404");
    expect(email("weekly").status).toBe(404);
  });

  it("shows each step without asking the server for anything", async () => {
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview");
    const fetched = vi.fn();
    vi.stubGlobal("fetch", fetched);
    for (const [state, heading] of [["sent", "Check your inbox"], ["day-full", "Try again tomorrow"], ["adding", "Adding you now"], ["in", "You’re in"]]) {
      const { unmount } = render(await show(state));
      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(heading);
      unmount();
    }
    expect(fetched).not.toHaveBeenCalled();
    expect(await email("weekly").text()).toContain("Unsubscribe");
  });
});
