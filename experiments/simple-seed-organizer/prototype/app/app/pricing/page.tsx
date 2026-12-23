"use client";

import Link from "next/link";
import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  Button,
  Callout,
  Grid,
  GridItem,
  Section,
  Stack,
} from "@beckharrisdesign/mvds";
import { PageSpinner } from "@/components/PageSpinner";
import { PricingCard } from "@/components/PricingCard";
import { useAuth } from "@/lib/auth-context";
import { getTierIndex, normalizeTier } from "@/lib/plans";
import toast from "react-hot-toast";

const HOME_GARDEN_PRICE_ID =
  process.env.NEXT_PUBLIC_STRIPE_PRICE_HOME_GARDEN_YEARLY;

function PricingContent() {
  const { user, loading: authLoading } = useAuth();
  const searchParams = useSearchParams();
  const reason = searchParams.get("reason");
  const [loadingPriceId, setLoadingPriceId] = useState<string | null>(null);
  const [currentTier, setCurrentTier] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [portalLoading, setPortalLoading] = useState(false);
  const [subscriptionLoading, setSubscriptionLoading] = useState(true);

  useEffect(() => {
    if (!user?.email) {
      setCurrentTier(null);
      setCustomerId(null);
      setSubscriptionLoading(false);
      return;
    }
    setSubscriptionLoading(true);
    fetch("/api/stripe/subscription", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: user.email }),
    })
      .then((res) => res.json())
      .then((data) => {
        setCurrentTier(data.tier ?? null);
        setCustomerId(data.customerId ?? null);
      })
      .catch(() => {
        setCurrentTier(null);
        setCustomerId(null);
      })
      .finally(() => setSubscriptionLoading(false));
  }, [user?.email]);

  const handleOpenPortal = async () => {
    if (!customerId) return;
    setPortalLoading(true);
    try {
      const res = await fetch("/api/stripe/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      if (data.url) window.location.href = data.url;
    } catch (err) {
      toast.error(
        "I'm having trouble reaching billing right now. Try reloading the page or waiting a few minutes.",
      );
    } finally {
      setPortalLoading(false);
    }
  };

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
    } catch (err) {
      toast.error(
        "I'm having trouble starting checkout right now. Try reloading the page or waiting a few minutes.",
      );
    } finally {
      setLoadingPriceId(null);
    }
  };

  const isLoadingPlans = authLoading || (user && subscriptionLoading);

  const isOnPaid = getTierIndex(normalizeTier(currentTier ?? "")) > 0;
  const isOnFree = !isOnPaid;

  const getStarted = (
    <Button asChild size="lg" className="w-full">
      <Link href="/#signup">Get started</Link>
    </Button>
  );
  const openPortal = (label: string) => (
    <Button
      variant="outline"
      size="lg"
      className="w-full"
      onClick={handleOpenPortal}
      disabled={portalLoading}
    >
      {portalLoading ? "Opening…" : label}
    </Button>
  );
  const backToApp = (
    <Button asChild variant="outline" size="lg" className="w-full">
      <Link href="/">Back to app</Link>
    </Button>
  );
  const currentPlan = (
    <p className="w-full text-center text-small font-medium">Current plan</p>
  );
  const upgrade = HOME_GARDEN_PRICE_ID ? (
    <Button
      size="lg"
      className="w-full"
      onClick={() => handleSubscribe(HOME_GARDEN_PRICE_ID)}
      disabled={loadingPriceId === HOME_GARDEN_PRICE_ID}
    >
      {loadingPriceId === HOME_GARDEN_PRICE_ID ? "Redirecting…" : "Upgrade"}
    </Button>
  ) : (
    getStarted
  );

  // Visitors with no account have no plan yet, so both cards invite them in.
  // "Seed Stash Starter" is the name billing and limits are stored under.
  const freeCard = user
    ? {
        title: "Seed Stash Starter",
        subTitle: "Free, forever",
        isCurrent: isOnFree,
        action:
          isOnPaid && customerId
            ? openPortal("Switch to Seed Stash Starter")
            : backToApp,
      }
    : {
        title: "Stash Starter",
        subTitle: "Seed organizing + photos",
        action: getStarted,
      };
  const paidAction = !user
    ? getStarted
    : !isOnPaid
      ? upgrade
      : customerId
        ? openPortal("Manage billing")
        : currentPlan;

  return (
    <main>
      <Section py={64}>
        <Stack gap={24}>
          <Button asChild variant="link" className="w-fit px-0">
            <Link href="/">{user ? "← Back to app" : "← Back to home"}</Link>
          </Button>
          {isLoadingPlans ? (
            <PageSpinner label="Loading your plan…" />
          ) : (
            <>
              {reason === "seeds" && (
                <Callout tone="warning">
                  <p className="font-semibold">
                    You&apos;ve reached your seed limit.
                  </p>
                  <p>
                    Upgrade to add unlimited seed packets to your collection.
                  </p>
                </Callout>
              )}
              {reason === "ai" && (
                <Callout tone="warning">
                  <p className="font-semibold">
                    You&apos;ve reached your AI extraction limit for this month.
                  </p>
                  <p>Upgrade for more AI-powered packet extraction.</p>
                </Callout>
              )}
              <Grid cols={{ base: 1, md: 12 }} className="gap-6 md:gap-y-10">
                <GridItem
                  span={{ base: 1, md: 12 }}
                  className="flex flex-col gap-4 md:grid md:grid-cols-2 md:items-baseline md:gap-6"
                >
                  <h1 className="text-h3 md:text-h2">Simple pricing</h1>
                  <p className="text-body">
                    Start free. Upgrade to one simple plan when your collection
                    outgrows it.
                  </p>
                </GridItem>
                <GridItem span={{ base: 1, md: 6 }}>
                  <PricingCard
                    {...freeCard}
                    features={["50 seed packets", "10 AI packets/month"]}
                    price="Free, forever"
                    headingLevel="h2"
                  />
                </GridItem>
                <GridItem span={{ base: 1, md: 6 }}>
                  <PricingCard
                    title="Home Garden"
                    subTitle="Everything unlocked"
                    isCurrent={isOnPaid}
                    features={["Unlimited seed packets", "50 AI packets/month"]}
                    price="$15/year"
                    action={paidAction}
                    headingLevel="h2"
                  />
                </GridItem>
              </Grid>
            </>
          )}
        </Stack>
      </Section>
    </main>
  );
}

/** @figma Vqr6VBy0O2D30LnymVIIC9:45:15 */
export default function PricingPage() {
  return (
    <Suspense fallback={<PageSpinner />}>
      <PricingContent />
    </Suspense>
  );
}
