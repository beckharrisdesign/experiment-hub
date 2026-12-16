/**
 * elk-photo-size-page: the page (3.2), the choice and the offer (3.3), the
 * button (3.4) and the events (3.6), against outcomes 1.1–1.6 and 1.8.
 * Above-the-fold layout itself is checked by screenshot (4.1); here the test
 * pins that the first section holds the answer and no price.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";

// The real tracker runs, so the events carry the kit's experiment_slug; only
// the GA transport underneath it is replaced.
const h = vi.hoisted(() => ({ trackEvent: vi.fn() }));
vi.mock("@/lib/analytics/ga", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/analytics/ga")>()),
  trackEvent: h.trackEvent,
}));

import PhotoSizePage, {
  metadata,
} from "@/app/etsy-listing-kit/etsy-photo-size/page";
import {
  ANSWER_ROWS,
  ETSY_ANNOUNCEMENT,
  ETSY_HELP,
} from "@/lib/etsy-listing-kit/photo-size";

beforeEach(() => {
  h.trackEvent.mockReset();
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/etsy-photo-size");
});
afterEach(() => window.history.replaceState(null, "", "/"));

const answer = () =>
  screen.getByRole("region", { name: /etsy listing photos: at least 2000px/i });
const pick = (name: RegExp) =>
  fireEvent.click(screen.getByRole("radio", { name }));
const events = () => h.trackEvent.mock.calls.map(([name]) => name);

// ---------------------------------------------------------------------------
// The answer, first (1.1, 1.2)
// ---------------------------------------------------------------------------

describe("The answer shows first", () => {
  it("opens with the headline, the sources date and four rows, and no price", () => {
    render(<PhotoSizePage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Etsy listing photos: at least 2000px on the shortest side",
    );
    const first = answer();
    expect(first).toHaveTextContent(/sources read 15 dec 2026/i);
    const rows = within(first).getAllByRole("listitem");
    expect(rows).toHaveLength(4);
    ANSWER_ROWS.forEach((row, i) =>
      expect(rows[i]).toHaveTextContent(row.text),
    );
    expect(first.textContent).not.toMatch(/\$\d/);
  });

  it("links each row to the Etsy page that states it", () => {
    render(<PhotoSizePage />);
    const rows = within(answer()).getAllByRole("listitem");
    ANSWER_ROWS.forEach((row, i) => {
      const link = within(rows[i]).getByRole("link");
      expect(link).toHaveAttribute("href", row.source);
      expect(link).toHaveAccessibleName(
        new RegExp(`source for ${row.label}`, "i"),
      );
    });
  });

  it("shows no price anywhere until a seller type is picked", () => {
    const { container } = render(<PhotoSizePage />);
    expect(container.textContent).not.toMatch(/\$3/);
  });

  it("sets its own title, not the kit landing’s", () => {
    expect(String(metadata.title)).toBe(
      "Etsy listing photo size: 2000px on the shortest side",
    );
  });
});

// ---------------------------------------------------------------------------
// Sources and where Etsy disagrees (1.2, 1.3)
// ---------------------------------------------------------------------------

describe("Sources", () => {
  it("lists both Etsy pages side by side", () => {
    render(<PhotoSizePage />);
    const sources = screen.getByRole("region", {
      name: /where these figures come from/i,
    });
    const links = within(sources).getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual([
      ETSY_HELP.url,
      ETSY_ANNOUNCEMENT.url,
    ]);
  });

  it("names where Etsy’s pages disagree, with both sources", () => {
    render(<PhotoSizePage />);
    const block = screen.getByRole("note", {
      name: /where etsy.s pages disagree/i,
    });
    expect(block).toHaveTextContent(/help article says to avoid square crops/i);
    expect(block).toHaveTextContent(/shop home shows every listing square/i);
    expect(block).toHaveTextContent(/keep your subject in the middle/i);
  });
});

// ---------------------------------------------------------------------------
// The choice and the offer (1.4, 1.5, 1.6)
// ---------------------------------------------------------------------------

describe("What are you listing?", () => {
  it("offers three choices", () => {
    render(<PhotoSizePage />);
    const group = screen.getByRole("radiogroup", {
      name: /what are you listing/i,
    });
    expect(
      within(group)
        .getAllByRole("radio")
        .map((r) => r.getAttribute("value")),
    ).toEqual(["prints", "embroidery", "photographed"]);
  });

  it.each([
    [
      /prints or wall art/i,
      /from your print file/i,
      "/etsy-listing-kit?type=wall-art",
    ],
    [
      /embroidery/i,
      /from your embroidery design/i,
      "/etsy-listing-kit?type=embroidery",
    ],
  ])(
    "shows the $3 offer for %s, with its own heading and one button",
    (choice, heading, href) => {
      render(<PhotoSizePage />);
      pick(choice);
      const offer = screen.getByRole("region", { name: heading });
      expect(offer).toHaveTextContent("$3");
      expect(offer).toHaveTextContent(/six .*2000 × 2000px/i);
      expect(offer).toHaveTextContent(
        /needs the design file itself, uploaded on the next page/i,
      );
      const buttons = within(offer).getAllByRole("link");
      expect(buttons).toHaveLength(1);
      // Same tab, so the visit's stored ad tags carry into the kit.
      expect(buttons[0]).toHaveAttribute("href", href);
      expect(buttons[0]).not.toHaveAttribute("target");
    },
  );

  it("tells a seller who photographs their product plainly, with no price", () => {
    const { container } = render(<PhotoSizePage />);
    pick(/something i photograph/i);
    expect(screen.getByText(/this kit isn.t for you/i)).toBeInTheDocument();
    expect(
      screen.getByText(/builds mockups from a design file/i),
    ).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\$3/);
    expect(
      screen.queryByRole("link", { name: /make my listing images/i }),
    ).toBeNull();
  });

  it("replaces the offer when the seller changes their answer", () => {
    render(<PhotoSizePage />);
    pick(/prints or wall art/i);
    pick(/something i photograph/i);
    expect(
      screen.queryByRole("link", { name: /make my listing images/i }),
    ).toBeNull();
    pick(/embroidery/i);
    expect(
      screen.getByRole("link", { name: /make my listing images/i }),
    ).toHaveAttribute("href", "/etsy-listing-kit?type=embroidery");
  });
});

// ---------------------------------------------------------------------------
// Events (1.8)
// ---------------------------------------------------------------------------

describe("The page’s events", () => {
  it("fire in order, each with the kit’s experiment_slug and the ad’s tags", () => {
    window.history.replaceState(
      null,
      "",
      "/etsy-photo-size?utm_campaign=x&gclid=y",
    );
    render(<PhotoSizePage />);
    pick(/prints or wall art/i);
    const button = screen.getByRole("link", {
      name: /make my listing images/i,
    });
    // jsdom can't navigate; the click handler is what's under test.
    button.addEventListener("click", (e) => e.preventDefault());
    fireEvent.click(button);

    expect(events()).toEqual([
      "photo_size_view",
      "seller_type_picked",
      "kit_cta_click",
    ]);
    const [view, picked, cta] = h.trackEvent.mock.calls.map(
      ([, props]) => props,
    );
    for (const props of [view, picked, cta]) {
      expect(props).toMatchObject({
        experiment_slug: "etsy-listing-kit",
        utm_campaign: "x",
        click_id: "y",
        landing_path: "/etsy-photo-size",
      });
    }
    expect(picked).toMatchObject({ seller_type: "prints" });
    expect(cta).toMatchObject({
      placement: "photo_size",
      product_type: "wall-art",
    });
  });

  it("sends seller_type_picked again on each new pick", () => {
    render(<PhotoSizePage />);
    pick(/something i photograph/i);
    pick(/embroidery/i);
    const picks = h.trackEvent.mock.calls.filter(
      ([name]) => name === "seller_type_picked",
    );
    expect(picks.map(([, p]) => p.seller_type)).toEqual([
      "photographed",
      "embroidery",
    ]);
  });
});
