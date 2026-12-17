/**
 * elk-photo-size-page 3.5, outcome 1.7: the ad's tags reach the order.
 *
 * A visitor lands on /etsy-photo-size?utm_campaign=x&gclid=y, picks a type,
 * follows the offer's button into the kit in the same tab (so the tab's
 * sessionStorage carries), and starts checkout. The kit's checkout builds its
 * form from attributionFromLocation(), exactly as app/etsy-listing-kit/page.tsx
 * does; the real checkout route and the real createOrder write the row, with
 * only Stripe and the database client replaced.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createElement } from "react";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";

const db = vi.hoisted(() => ({ inserted: [] as Record<string, unknown>[] }));

vi.mock("@/lib/analytics/ga", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/analytics/ga")>()),
  trackEvent: vi.fn(),
}));
vi.mock("@/lib/etsy-listing-kit/stripe", () => ({
  stripe: {
    checkout: {
      sessions: {
        create: async () => ({ id: "cs_1", url: "https://stripe.test/cs_1" }),
      },
    },
  },
  isLiveMode: () => false,
}));
vi.mock("@/lib/etsy-listing-kit/supabase-admin", () => ({
  createAdminSupabaseClient: () => ({
    from: () => ({
      insert: (row: Record<string, unknown>) => {
        db.inserted.push(row);
        return {
          select: () => ({
            single: async () => ({ data: { id: "ord-1" }, error: null }),
          }),
        };
      },
      update: () => ({ eq: async () => ({ error: null }) }),
    }),
    storage: { from: () => ({ upload: async () => ({ error: null }) }) },
  }),
}));

import PhotoSizePage from "@/app/etsy-listing-kit/etsy-photo-size/page";
import { attributionFromLocation } from "@/lib/etsy-listing-kit/analytics";
import { landingProductType } from "@/lib/etsy-listing-kit/upload";
import { POST } from "@/app/etsy-listing-kit/api/checkout/route";

beforeEach(() => {
  db.inserted = [];
  window.sessionStorage.clear();
});
afterEach(() => window.history.replaceState(null, "", "/"));

/** The kit's checkout form, as the landing page builds it. */
function checkoutForm(type: string): FormData {
  const fd = new FormData();
  fd.append("type", type);
  if (type === "wall-art") fd.append("vibe", "japandi");
  fd.append(
    "design",
    new File([new Uint8Array([1, 2, 3])], "print.png", { type: "image/png" }),
  );
  for (const [k, v] of Object.entries(attributionFromLocation()))
    if (v) fd.append(k, v);
  fd.append("traffic_type", "visitor");
  return fd;
}

describe("The ad’s tags reach the order", () => {
  it("records utm_campaign, click_id and landing_path from the photo-size page", async () => {
    // On the kit's own host the browser path is /etsy-photo-size (middleware rewrites it).
    window.history.replaceState(
      null,
      "",
      "/etsy-photo-size?utm_campaign=x&gclid=y",
    );
    render(createElement(PhotoSizePage));
    fireEvent.click(screen.getByRole("radio", { name: /prints or wall art/i }));
    const href = screen
      .getByRole("link", { name: /make my listing images/i })
      .getAttribute("href");
    cleanup();

    // Follow the button in the same tab: the query string is the kit's, not the ad's.
    window.history.replaceState(null, "", href);
    expect(window.location.search).toBe("?type=wall-art");
    const type = landingProductType(window.location.search);
    expect(type).toBe("wall-art");

    const res = await POST({
      formData: async () => checkoutForm(type!),
      headers: new Headers({ origin: "http://localhost" }),
      nextUrl: { origin: "http://localhost" },
    } as never);
    expect(res.status).toBe(200);

    expect(db.inserted).toHaveLength(1);
    expect(db.inserted[0]).toMatchObject({
      product_type: "wall-art",
      utm_campaign: "x",
      click_id: "y",
      landing_path: "/etsy-photo-size",
    });
  });
});
