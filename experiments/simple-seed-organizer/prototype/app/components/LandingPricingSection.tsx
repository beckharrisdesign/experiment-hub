"use client";

import { Button, Grid, GridItem, Section } from "@beckharrisdesign/mvds";
import { PricingCard } from "./PricingCard";

const HOME_GARDEN_PRICE_ID =
  process.env.NEXT_PUBLIC_STRIPE_PRICE_HOME_GARDEN_YEARLY;

export interface LandingPricingSectionProps {
  onSubscribe: (priceId: string) => void;
  loadingPriceId: string | null;
}

/** @figma Vqr6VBy0O2D30LnymVIIC9:28:84 */
export function LandingPricingSection({
  onSubscribe,
  loadingPriceId,
}: LandingPricingSectionProps) {
  const getStarted = (
    <Button asChild size="lg" className="w-full">
      <a href="#signup">Get started</a>
    </Button>
  );

  return (
    <Section id="pricing" py={64}>
      <Grid cols={{ base: 1, md: 12 }} className="gap-6 md:gap-y-10">
        <GridItem
          span={{ base: 1, md: 12 }}
          className="flex flex-col gap-4 md:grid md:grid-cols-2 md:items-baseline md:gap-6"
        >
          <h2 className="text-h3 md:text-h2">
            Simple plans for real‑life gardeners
          </h2>
          <p className="text-body">
            Start free, stay free as long as you like, and upgrade to one simple
            plan when your collection outgrows it.
          </p>
        </GridItem>
        <GridItem span={{ base: 1, md: 6 }}>
          <PricingCard
            title="Stash Starter"
            subTitle="Seed organizing + photos"
            features={["50 seed packets", "10 AI packets/month"]}
            price="Free, forever"
            action={getStarted}
          />
        </GridItem>
        <GridItem span={{ base: 1, md: 6 }}>
          <PricingCard
            title="Home Garden"
            subTitle="Everything unlocked"
            features={["Unlimited seed packets", "50 AI packets/month"]}
            price="$15/year"
            action={
              HOME_GARDEN_PRICE_ID ? (
                <Button
                  size="lg"
                  className="w-full"
                  onClick={() => onSubscribe(HOME_GARDEN_PRICE_ID)}
                  disabled={loadingPriceId === HOME_GARDEN_PRICE_ID}
                >
                  {loadingPriceId === HOME_GARDEN_PRICE_ID
                    ? "Redirecting…"
                    : "Subscribe"}
                </Button>
              ) : (
                getStarted
              )
            }
          />
        </GridItem>
      </Grid>
    </Section>
  );
}
