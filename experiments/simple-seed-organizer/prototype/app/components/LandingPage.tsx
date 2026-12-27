"use client";

import { useEffect } from "react";
import { LandingBlogSection } from "./LandingBlogSection";
import { LandingFeaturesSection } from "./LandingFeaturesSection";
import { LandingHero } from "./LandingHero";
import { LandingPricingSection } from "./LandingPricingSection";
import { LandingProblemSection } from "./LandingProblemSection";
import { LandingSignupSection } from "./LandingSignupSection";

/** @figma Vqr6VBy0O2D30LnymVIIC9:28:84 */
export function LandingPage() {
  // The page draws after the session check, too late for the browser to find
  // the section in links such as `/#pricing`.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);

  return (
    <main>
      <LandingHero />
      <LandingFeaturesSection />
      <LandingPricingSection />
      <LandingProblemSection />
      <LandingBlogSection />
      <LandingSignupSection />
    </main>
  );
}
