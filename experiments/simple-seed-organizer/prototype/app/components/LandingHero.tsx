"use client";

import Image from "next/image";
import {
  Button,
  Grid,
  GridItem,
  MediaFrame,
  Section,
  Stack,
} from "@beckharrisdesign/mvds";

/** @figma Vqr6VBy0O2D30LnymVIIC9:28:84 */
export function LandingHero() {
  return (
    <Section id="hero" py={64}>
      <Grid cols={{ base: 1, md: 12 }} gap={24} className="items-center">
        <GridItem span={{ base: 1, md: 5, lg: 4 }}>
          <Stack gap={24} align="start">
            <h1 className="text-h2 lg:text-h1">Super simple seed inventory.</h1>
            <p className="text-body">
              No garden planning. No calendars. No design tools. Just your seed
              inventory, simple and fast.
            </p>
            <Button asChild size="lg" className="w-full md:w-fit">
              <a href="#signup">Get started</a>
            </Button>
          </Stack>
        </GridItem>
        <GridItem span={{ base: 1, md: 7, lg: 8 }}>
          <MediaFrame ratio="video">
            <Image
              src="/plc/seed-box.jpg"
              alt="Painted illustration of a wooden box of seed packets with a few loose seeds and a pencil"
              width={1200}
              height={800}
              sizes="(min-width: 1280px) 803px, (min-width: 768px) 65vw, 100vw"
              preload
              className="size-full object-cover"
            />
          </MediaFrame>
        </GridItem>
      </Grid>
    </Section>
  );
}
