import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The signed-out pages take every color, font and corner from the MVDS tokens
// in app/plc-theme.css. This fails when a value is typed into one of them.
// The logo keeps its own greens, so components/LogoMark.tsx isn't listed.
const FILES = [
  "app/forgot-password/page.tsx",
  "app/login/page.tsx",
  "app/pricing/page.tsx",
  "app/privacy/page.tsx",
  "app/reset-password/page.tsx",
  "app/terms/page.tsx",
  "components/AuthForm.tsx",
  "components/BlogLink.tsx",
  "components/LandingBlogSection.tsx",
  "components/LandingFeaturesSection.tsx",
  "components/LandingFooter.tsx",
  "components/LandingHero.tsx",
  "components/LandingPage.tsx",
  "components/LandingPricingSection.tsx",
  "components/LandingProblemSection.tsx",
  "components/LandingSignupSection.tsx",
  "components/LegalPage.tsx",
  "components/LineIcon.tsx",
  "components/Lockup.tsx",
  "components/NarrowPage.tsx",
  "components/PageSpinner.tsx",
  "components/PlcHeader.tsx",
  "components/PricingCard.tsx",
];

const HUES =
  "white|black|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";

const TYPED_IN: [string, RegExp][] = [
  ["hex color", /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])/i],
  ["color function", /\b(?:rgba?|hsla?|oklch|oklab)\(/],
  [
    "Tailwind palette color",
    new RegExp(`-(?:${HUES})(?:-\\d{2,3})?(?:/\\d+)?(?=[\\s"'\`])`),
  ],
  [
    "old app color token",
    /--(?:green|brand|bg|age)-|--text-(?:heading|label|muted|subtle)/,
  ],
  ["corner", /\brounded-(?!full\b)/],
  ["font", /\bInter\b|font-\[|fontFamily/],
  ["text size", /\btext-(?:(?:xs|sm|base|lg|xl|\dxl)\b|\[)/],
  ["inline style", /\bstyle=/],
];

describe("signed-out pages use tokens only", () => {
  it.each(FILES)("%s", (file) => {
    const source = readFileSync(file, "utf8");
    const found = TYPED_IN.flatMap(([kind, pattern]) => {
      const match = source.match(pattern);
      return match ? [`${kind}: ${match[0]}`] : [];
    });
    expect(found).toEqual([]);
  });

  it("catches the values it is meant to catch", () => {
    const old = `<a className="bg-[#16a34a] text-white rounded-lg text-sm" style={{}}>`;
    const caught = TYPED_IN.filter(([, p]) => p.test(old)).map(([k]) => k);
    expect(caught).toEqual([
      "hex color",
      "Tailwind palette color",
      "corner",
      "text size",
      "inline style",
    ]);
  });
});
