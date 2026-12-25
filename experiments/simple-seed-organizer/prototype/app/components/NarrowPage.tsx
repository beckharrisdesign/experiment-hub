"use client";

import type { ReactNode } from "react";
import { Grid, GridItem, Section, Stack } from "@beckharrisdesign/mvds";

interface NarrowPageProps {
  title: string;
  intro: string;
  children?: ReactNode;
}

/**
 * Sign in and both password pages: one column in the middle third.
 *
 * @figma Vqr6VBy0O2D30LnymVIIC9:28:381
 */
export function NarrowPage({ title, intro, children }: NarrowPageProps) {
  return (
    <main>
      <Section py={64}>
        <Grid cols={{ base: 1, md: 12 }} gap={24}>
          <GridItem
            span={{ base: 1, md: 8, lg: 4 }}
            start={{ base: 1, md: 3, lg: 5 }}
          >
            <Stack gap={24}>
              <h1 className="text-h3 md:text-h2">{title}</h1>
              <p className="text-body" role="status">
                {intro}
              </p>
              {children}
            </Stack>
          </GridItem>
        </Grid>
      </Section>
    </main>
  );
}
