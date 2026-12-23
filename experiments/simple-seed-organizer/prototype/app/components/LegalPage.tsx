"use client";

import type { ReactNode } from "react";
import { Grid, GridItem, Section, Stack } from "@beckharrisdesign/mvds";

interface LegalPageProps {
  title: string;
  updated: string;
  children: ReactNode;
}

/**
 * Shared template for Privacy and Terms: text held to 8 of 12 columns.
 *
 * @figma Vqr6VBy0O2D30LnymVIIC9:34:807
 */
export function LegalPage({ title, updated, children }: LegalPageProps) {
  return (
    <main>
      <Section py={64}>
        <Grid cols={{ base: 1, md: 12 }} gap={24}>
          <GridItem
            span={{ base: 1, md: 10, lg: 8 }}
            start={{ base: 1, md: 2, lg: 3 }}
          >
            <Stack gap={24}>
              <h1 className="text-h3 md:text-h2">{title}</h1>
              <p className="text-small">Last updated: {updated}</p>
              {children}
            </Stack>
          </GridItem>
        </Grid>
      </Section>
    </main>
  );
}
