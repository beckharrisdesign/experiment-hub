"use client";

import { Grid, GridItem, Section, Stack } from "@beckharrisdesign/mvds";
import { LineIcon } from "./LineIcon";

const FEATURES = [
  {
    title: "Quick Inventory",
    text: "Add seeds in seconds. Just name, variety, and source. Add details later if you want.",
    icon: "M12 4v16m8-8H4",
  },
  {
    title: "Instant Search",
    text: "Find any seed in under 10 seconds. Search by name, variety, or category.",
    icon: "M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z",
  },
  {
    title: "Use-First List",
    text: "See which seeds are expiring soon, so you use them before they go bad.",
    icon: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01",
  },
];

/** @figma Vqr6VBy0O2D30LnymVIIC9:28:84 */
export function LandingFeaturesSection() {
  return (
    <Section id="features" bg="muted" py={64}>
      <Stack gap={40}>
        <h2 className="text-center text-h3 md:text-h2">
          The simplest way to track your seed collection
        </h2>
        <Grid cols={{ base: 1, md: 12 }} className="gap-8 md:gap-6">
          {FEATURES.map(({ title, text, icon }) => (
            <GridItem key={title} span={{ base: 1, md: 4 }}>
              <Stack gap={8} align="center" className="text-center">
                <LineIcon path={icon} />
                <h3 className="text-h4">{title}</h3>
                <p className="text-body">{text}</p>
              </Stack>
            </GridItem>
          ))}
        </Grid>
      </Stack>
    </Section>
  );
}
