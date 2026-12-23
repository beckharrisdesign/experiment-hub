"use client";

import Image from "next/image";
import { useState } from "react";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Grid,
  GridItem,
  Section,
  Stack,
} from "@beckharrisdesign/mvds";
import type { BlogClick } from "@/lib/analytics";
import { guideForDate } from "@/lib/plc-guides";
import { BlogLink } from "./BlogLink";

interface ArticleCardProps {
  title: string;
  text: string;
  image: string;
  alt: string;
  path: string;
  linkText: string;
  click: BlogClick;
}

function ArticleCard({
  title,
  text,
  image,
  alt,
  path,
  linkText,
  click,
}: ArticleCardProps) {
  return (
    <Card className="h-full">
      <Image
        src={image}
        alt={alt}
        width={1200}
        height={800}
        sizes="(min-width: 1280px) 596px, (min-width: 768px) 50vw, 100vw"
        className="h-auto w-full"
      />
      <CardHeader>
        <CardTitle>
          <h3 className="md:text-balance">{title}</h3>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-start gap-2">
        <p className="text-body">{text}</p>
        <Button asChild variant="link" className="px-0">
          <BlogLink path={path} click={click}>
            {linkText}
          </BlogLink>
        </Button>
      </CardContent>
    </Card>
  );
}

/**
 * Points visitors to Peace Love & Compost. Katy wrote this copy in Figma, so
 * keep it word for word.
 *
 * The month is read in the browser: the landing page only draws there, after
 * the session check, so a built page never holds an old month.
 *
 * @figma Vqr6VBy0O2D30LnymVIIC9:28:484
 */
export function LandingBlogSection() {
  const [guide] = useState(() => guideForDate(new Date()));

  return (
    <Section id="blog" py={64}>
      <Grid cols={{ base: 1, md: 12 }} className="gap-6 md:gap-y-10">
        <GridItem
          span={{ base: 1, md: 8 }}
          start={{ base: 1, md: 3 }}
          className="flex flex-col items-center gap-4 text-center"
        >
          <p className="text-small font-semibold">Peace Love &amp; Compost</p>
          <h2 className="text-h3 md:text-h2">
            I write about <br className="md:hidden" />
            gardening, too.
          </h2>
          <Button
            asChild
            variant="outline"
            size="lg"
            className="w-full md:w-fit"
          >
            <BlogLink path="/" click={{ link: "blog_home" }}>
              Visit the blog
            </BlogLink>
          </Button>
        </GridItem>
        <GridItem span={{ base: 1, md: 6 }}>
          <ArticleCard
            title={guide.title}
            text={guide.text}
            image={guide.image}
            alt={guide.alt}
            path={guide.path}
            linkText="Read this month's guide"
            click={{ link: "month_guide", month: guide.month }}
          />
        </GridItem>
        <GridItem span={{ base: 1, md: 6 }}>
          <ArticleCard
            title="How long do seeds last?"
            text="A chart of how long vegetable seeds stay good, from university extension sources."
            image="/plc/seed-life.jpg"
            alt="Painted illustration of vegetable seeds sprouting on a damp paper towel beside a glass jar"
            path="/how-long-do-seeds-last/"
            linkText="See the seed chart"
            click={{ link: "seed_chart" }}
          />
        </GridItem>
      </Grid>
    </Section>
  );
}
