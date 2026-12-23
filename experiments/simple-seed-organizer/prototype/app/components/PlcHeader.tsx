"use client";

import Link from "next/link";
import { Button, Chrome, Container, Inline } from "@beckharrisdesign/mvds";
import { Lockup } from "./Lockup";

interface PlcHeaderProps {
  signedIn?: boolean;
}

/**
 * Header for the pages with the Peace Love & Compost look. The section links
 * carry the full path, so they work from every page.
 *
 * @figma Vqr6VBy0O2D30LnymVIIC9:28:84
 */
export function PlcHeader({ signedIn }: PlcHeaderProps) {
  return (
    <Chrome position="top" role="banner" data-brand="plc" className="dark">
      <Container className="flex h-full items-center justify-between">
        <Lockup />
        {signedIn ? (
          <Button asChild variant="ghost">
            <Link href="/profile">Profile</Link>
          </Button>
        ) : (
          <Inline gap={8}>
            <nav aria-label="Landing page" className="hidden gap-2 md:flex">
              <Button asChild variant="ghost">
                <Link href="/#features">Features</Link>
              </Button>
              <Button asChild variant="ghost">
                <Link href="/#pricing">Pricing</Link>
              </Button>
            </nav>
            <Button asChild variant="ghost">
              <Link href="/login">Login</Link>
            </Button>
            <Button asChild size="lg" className="hidden md:inline-flex">
              <Link href="/#signup">Get started</Link>
            </Button>
          </Inline>
        )}
      </Container>
    </Chrome>
  );
}
