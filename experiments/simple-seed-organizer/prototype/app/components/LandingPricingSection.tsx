"use client";

import { Button, Grid, GridItem, Section } from "@beckharrisdesign/mvds";
import { PricingCard } from "./PricingCard";

/**
 * Both plans start with an account, so both buttons lead to the sign-up form.
 * Paying happens on Pricing, once someone is signed in.
 *
 * @figma Vqr6VBy0O2D30LnymVIIC9:28:84
 */
export function LandingPricingSection() {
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
            action={getStarted}
          />
        </GridItem>
      </Grid>
    </Section>
  );
}
