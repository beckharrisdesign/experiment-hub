"use client";

import type { ReactNode } from "react";
import {
  Badge,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@beckharrisdesign/mvds";

export interface PricingCardProps {
  title: string;
  subTitle: string;
  /** Marks the plan someone signed in is on. */
  isCurrent?: boolean;
  features: string[];
  /** Display price, e.g. '$15/year'. */
  price: string;
  /** One full-width button or link, `size="lg"`. */
  action: ReactNode;
  /** `h3` under a section heading, `h2` right under the page title. */
  headingLevel?: "h2" | "h3";
}

/**
 * One plan, on the landing page and on Pricing.
 *
 * @figma Vqr6VBy0O2D30LnymVIIC9:45:15
 */
export function PricingCard({
  title,
  subTitle,
  isCurrent,
  features,
  price,
  action,
  headingLevel: Heading = "h3",
}: PricingCardProps) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>
          <Heading>{title}</Heading>
        </CardTitle>
        <CardDescription>{subTitle}</CardDescription>
        {isCurrent && (
          <CardAction>
            <Badge>Current plan</Badge>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-2">
        <ul className="flex flex-1 flex-col gap-2 text-body">
          {features.map((feature) => (
            <li key={feature}>{feature}</li>
          ))}
        </ul>
        <p className="text-h4">{price}</p>
      </CardContent>
      <CardFooter>{action}</CardFooter>
    </Card>
  );
}
