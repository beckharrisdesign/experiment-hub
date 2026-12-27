// @vitest-environment jsdom
/**
 * What people see before and after they have an account, and how each page
 * talks to billing. Spec: seed-organizer-account-first (Release 1).
 */
import React from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BILLING_UNAVAILABLE } from "@/lib/plans";

const app = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_STRIPE_PRICE_HOME_GARDEN_YEARLY = "price_home_garden";
  return { user: null as null | { id: string; email: string } };
});

vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({ user: app.user, loading: false, signOut: vi.fn() }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
}));

import PricingPage from "@/app/pricing/page";
import { LandingPage } from "./LandingPage";
import { Profile } from "./Profile";

const FREE = {
  tier: "Seed Stash Starter",
  status: "free",
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
  hasBilling: false,
  invoices: [],
};
const PAID = {
  ...FREE,
  tier: "Home Garden",
  status: "active",
  currentPeriodEnd: "2027-06-01T12:00:00Z",
  hasBilling: true,
};

const fetchMock = vi.fn();
/** Answer each billing address, and let everything else succeed. */
function billing(plan: unknown, planStatus = 200) {
  fetchMock.mockImplementation(async (url: string) => {
    if (url === "/api/stripe/subscription") {
      return new Response(JSON.stringify(plan), { status: planStatus });
    }
    if (url.startsWith("/api/stripe/")) {
      return new Response(JSON.stringify({ error: "stop here" }), {
        status: 500,
      });
    }
    return new Response(JSON.stringify({ completions: 0 }));
  });
}
const callsTo = (url: string) =>
  fetchMock.mock.calls.filter(([called]) => called === url);
/** The Home Garden card, found by its heading. */
function homeGarden() {
  const heading = screen.getByRole("heading", { name: "Home Garden" });
  return within(heading.closest('[data-slot="card"]') as HTMLElement);
}

beforeEach(() => {
  app.user = null;
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(cleanup);

describe("a visitor without an account picks Home Garden", () => {
  it("leads to the sign-up form on the landing page", () => {
    const { container } = render(<LandingPage />);
    const link = homeGarden().getByRole("link", { name: "Get started" });
    expect(link.getAttribute("href")).toBe("#signup");
    expect(container.querySelector("#signup")).not.toBeNull();
    expect(screen.queryByText("Subscribe")).toBeNull();
    fireEvent.click(link);
    expect(callsTo("/api/stripe/checkout")).toHaveLength(0);
  });

  it("leads to the sign-up form from Pricing", () => {
    render(<PricingPage />);
    const link = homeGarden().getByRole("link", { name: "Get started" });
    expect(link.getAttribute("href")).toBe("/#signup");
  });
});

describe("Pricing, signed in", () => {
  beforeEach(() => {
    app.user = { id: "u1", email: "ana@example.test" };
  });

  it("asks for checkout without naming a price, an email or an account", async () => {
    billing(FREE);
    render(<PricingPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Upgrade" }));
    await waitFor(() =>
      expect(callsTo("/api/stripe/checkout")).toHaveLength(1),
    );
    const [, init] = callsTo("/api/stripe/checkout")[0];
    expect(init).toEqual({ method: "POST" });
  });

  it("opens billing for the paid plan without a customer ID", async () => {
    billing(PAID);
    render(<PricingPage />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Manage billing" }),
    );
    await waitFor(() => expect(callsTo("/api/stripe/portal")).toHaveLength(1));
    expect(callsTo("/api/stripe/portal")[0][1]).toEqual({ method: "POST" });
  });

  it("says so when the plan can't be read, and names no current plan", async () => {
    billing({ error: "down" }, 500);
    render(<PricingPage />);
    expect(await screen.findByText(BILLING_UNAVAILABLE)).toBeTruthy();
    expect(screen.queryByText("Current plan")).toBeNull();
  });
});

describe("Profile", () => {
  const box = () =>
    within(document.querySelector("#subscription") as HTMLElement);

  beforeEach(() => {
    app.user = { id: "u1", email: "ana@example.test" };
  });

  it("opens billing without a customer ID", async () => {
    billing(PAID);
    render(<Profile />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Manage subscription" }),
    );
    await waitFor(() => expect(callsTo("/api/stripe/portal")).toHaveLength(1));
    expect(callsTo("/api/stripe/portal")[0][1]).toEqual({ method: "POST" });
  });

  it("offers Upgrade to someone who never had a plan", async () => {
    billing(FREE);
    render(<Profile />);
    expect(await screen.findByText("Upgrade plan")).toBeTruthy();
    expect(box().queryByText("Manage subscription")).toBeNull();
  });

  it("says so when the plan can't be read, and doesn't call it free", async () => {
    billing({ error: "down" }, 500);
    render(<Profile />);
    await waitFor(() =>
      expect(box().queryByText(BILLING_UNAVAILABLE)).toBeTruthy(),
    );
    expect(screen.queryByText(/Seed Stash Starter/)).toBeNull();
    expect(box().queryByText("Upgrade plan")).toBeNull();
  });
});
