"use client";

import { Fragment } from "react";
import { Grid, GridItem, Section, Stack } from "@beckharrisdesign/mvds";
import { LineIcon } from "./LineIcon";

const PROBLEMS = [
  {
    title: "Rebuying duplicates",
    text: "Can't remember what you own, so you buy the same seeds again.",
    icon: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z",
  },
  {
    title: "Lost seed info",
    text: "Can't find planting depth or spacing when you need it.",
    icon: "M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z",
  },
  {
    title: "Wasted seeds",
    text: "Don't know which are still viable, so old packets go unused.",
    icon: "M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  },
];

/** @figma Vqr6VBy0O2D30LnymVIIC9:28:84 */
export function LandingProblemSection() {
  return (
    <Section id="problem" bg="muted" py={64}>
      <Grid cols={{ base: 1, md: 12 }} className="gap-10 md:gap-6">
        <GridItem span={{ base: 1, md: 4 }}>
          <h2 className="text-h3 lg:text-h2">
            Stop struggling with your seed collection.
          </h2>
        </GridItem>
        <GridItem span={{ base: 1, md: 8 }}>
          <Stack className="gap-8 md:gap-6">
            {PROBLEMS.map(({ title, text, icon }, i) => (
              <Fragment key={title}>
                {i > 0 && <hr className="hidden border-border md:block" />}
                <Grid cols={{ base: 1, md: 8 }} className="gap-2 md:gap-6">
                  <GridItem
                    span={{ base: 1, md: 4 }}
                    className="flex flex-col gap-2 md:flex-row md:items-center md:gap-4"
                  >
                    <LineIcon path={icon} />
                    <h3 className="text-h4">{title}</h3>
                  </GridItem>
                  <GridItem span={{ base: 1, md: 4 }}>
                    <p className="text-body">{text}</p>
                  </GridItem>
                </Grid>
              </Fragment>
            ))}
          </Stack>
        </GridItem>
      </Grid>
    </Section>
  );
}
