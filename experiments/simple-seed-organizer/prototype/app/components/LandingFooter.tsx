"use client";

import Link from "next/link";
import { Grid, GridItem, Section, Stack } from "@beckharrisdesign/mvds";
import { BlogLink } from "./BlogLink";
import { Lockup } from "./Lockup";

const LINK = "text-small font-semibold underline underline-offset-4";

/**
 * Footer for everyone who isn't signed in.
 *
 * @figma Vqr6VBy0O2D30LnymVIIC9:28:84
 */
export function LandingFooter() {
  return (
    <footer data-brand="plc" className="dark">
      <Section py={64}>
        <Grid cols={{ base: 1, md: 12 }} gap={24}>
          <GridItem span={{ base: 1, md: 5, lg: 4 }}>
            <Stack gap={16}>
              <Lockup />
              <p className="text-small">
                © 2026 Simple Seed Organizer. All rights reserved.
              </p>
            </Stack>
          </GridItem>
          <GridItem span={{ base: 1, md: 7, lg: 8 }}>
            <nav
              aria-label="Footer"
              className="flex flex-wrap gap-x-6 gap-y-4 md:min-h-11 md:items-center"
            >
              <BlogLink path="/" click={{ link: "footer" }} className={LINK}>
                Peace Love &amp; Compost
              </BlogLink>
              <Link href="/privacy" className={LINK}>
                Privacy Policy
              </Link>
              <Link href="/terms" className={LINK}>
                Terms of Service
              </Link>
              <a href="mailto:katy@beckharrisdesign.com" className={LINK}>
                Contact
              </a>
            </nav>
          </GridItem>
        </Grid>
      </Section>
    </footer>
  );
}
