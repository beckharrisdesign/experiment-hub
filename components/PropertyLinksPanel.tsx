/**
 * The edit-mode Links panel (openspec/changes/experiment-property-links,
 * design User flow 3–5, Figma `02.2 Proposed — columns`).
 *
 * At L each group is one band of three columns: the group name, the service
 * name as the link itself, and the property's identifier. A hairline sits
 * between bands. At S each band stacks. MVDS components throughout: no raw
 * flex, grid or margin classes, no hardcoded colors.
 *
 * Server component: the page renders it only in edit mode, so the URLs never
 * reach a visitor's HTML or a client bundle.
 */
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Grid,
  GridItem,
  Inline,
  Stack,
} from "@beckharrisdesign/mvds";
import type { PropertyLinkGroup } from "@/lib/property-links";

export interface PropertyLinksPanelProps {
  /** Resolved by `resolvePropertyLinks`, in the panel's fixed group order. */
  groups: PropertyLinkGroup[];
}

export default function PropertyLinksPanel({ groups }: PropertyLinksPanelProps) {
  if (groups.length === 0) return null;
  return (
    // mvds-light (app/globals.css): a white MVDS card on the dark hero, per Figma 02.2.
    <Card data-testid="property-links-panel" className="mvds-light">
      <CardHeader>
        <Inline gap={16} align="baseline" justify="between">
          <CardTitle>Links</CardTitle>
          <CardDescription>Edit mode only · opens in a new tab</CardDescription>
        </Inline>
      </CardHeader>
      <CardContent>
        <Stack gap={0}>
          {groups.map(({ group, links }) => (
            <Grid
              key={group}
              cols={{ base: 1, lg: 12 }}
              gap={8}
              className="border-border py-3.5 first:pt-0 last:pb-0 [&:not(:first-child)]:border-t"
              data-testid="property-links-group"
            >
              <GridItem span={{ base: 1, lg: 2 }}>
                {/* font-sans: the hub sets every heading in Fraunces (app/globals.css). */}
                <h3 className="font-sans text-[11px] font-medium uppercase leading-5 tracking-[0.1em] text-muted-foreground">
                  {group}
                </h3>
              </GridItem>
              <GridItem span={{ base: 1, lg: 10 }}>
                <Stack gap={8}>
                  {links.map((link) => (
                    <Grid key={link.href} cols={{ base: 1, lg: 10 }} gap={4}>
                      <GridItem span={{ base: 1, lg: 3 }}>
                        <Inline gap={8} align="center">
                          <a
                            href={link.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm font-medium leading-5 text-card-foreground underline-offset-4 hover:underline focus-visible:underline"
                          >
                            {link.label}
                            <span aria-hidden="true" className="text-xs text-muted-foreground">
                              {" ↗"}
                            </span>
                            <span className="sr-only"> (opens in a new tab)</span>
                          </a>
                          {link.badge && <Badge variant="muted">{link.badge}</Badge>}
                        </Inline>
                      </GridItem>
                      <GridItem span={{ base: 1, lg: 7 }}>
                        <span className="break-all font-mono text-xs leading-5 text-muted-foreground">
                          {link.detail}
                        </span>
                      </GridItem>
                    </Grid>
                  ))}
                </Stack>
              </GridItem>
            </Grid>
          ))}
        </Stack>
      </CardContent>
    </Card>
  );
}
