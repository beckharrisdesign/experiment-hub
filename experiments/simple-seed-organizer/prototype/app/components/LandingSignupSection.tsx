"use client";

import { Grid, GridItem, Section } from "@beckharrisdesign/mvds";
import { AuthForm } from "./AuthForm";

/** @figma Vqr6VBy0O2D30LnymVIIC9:28:84 */
export function LandingSignupSection() {
  return (
    <Section id="signup" bg="secondary" py={64}>
      <Grid cols={{ base: 1, md: 12 }} className="gap-6 md:gap-y-10">
        <GridItem
          span={{ base: 1, md: 8 }}
          start={{ base: 1, md: 3 }}
          className="flex flex-col gap-4 text-center text-secondary-foreground"
        >
          <h2 className="text-h3 md:text-h2">Get started for free</h2>
          <p className="text-body">
            Enter your email and password. Same flow for new and returning
            users.
          </p>
        </GridItem>
        <GridItem
          span={{ base: 1, md: 8, lg: 4 }}
          start={{ base: 1, md: 3, lg: 5 }}
        >
          <AuthForm onSuccess={() => {}} headingLevel="h3" />
        </GridItem>
      </Grid>
    </Section>
  );
}
