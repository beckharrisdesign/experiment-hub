"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useAuth } from "@/lib/auth-context";
import { LandingBlogSection } from "./LandingBlogSection";
import { LandingFeaturesSection } from "./LandingFeaturesSection";
import { LandingHero } from "./LandingHero";
import { LandingPricingSection } from "./LandingPricingSection";
import { LandingProblemSection } from "./LandingProblemSection";
import { LandingSignupSection } from "./LandingSignupSection";

/** @figma Vqr6VBy0O2D30LnymVIIC9:28:84 */
export function LandingPage() {
  const { user } = useAuth();
  const [loadingPriceId, setLoadingPriceId] = useState<string | null>(null);

  // The page draws after the session check, too late for the browser to find
  // the section in links such as `/#pricing`.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);

  const handleSubscribe = async (priceId: string) => {
    if (!priceId) return;
    setLoadingPriceId(priceId);
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          priceId,
          customerEmail: user?.email ?? undefined,
        }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      if (data.url) window.location.href = data.url;
    } catch {
      toast.error(
        "I'm having trouble starting checkout right now. Try reloading the page or waiting a few minutes.",
      );
    } finally {
      setLoadingPriceId(null);
    }
  };

  return (
    <main>
      <LandingHero />
      <LandingFeaturesSection />
      <LandingPricingSection
        onSubscribe={handleSubscribe}
        loadingPriceId={loadingPriceId}
      />
      <LandingProblemSection />
      <LandingBlogSection />
      <LandingSignupSection />
    </main>
  );
}
