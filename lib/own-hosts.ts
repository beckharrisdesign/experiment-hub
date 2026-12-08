/**
 * Experiments the hub serves under a labs path that have their own address.
 * The own address is the official one: it is the Search Console property, and
 * Google has it indexed. So on the production deploy, a page asked for under
 * the labs path is sent there for good (308), the way /dither already is
 * (lib/static-sites.ts). Without that, each experiment answers at two
 * addresses and visits to the labs copy never reach its Search Console.
 *
 * API routes stay where they are: Stripe webhooks, checkout and any request
 * already in flight keep working at the labs path. Preview deploys and local
 * dev keep serving the labs path, so a change can still be tried there.
 *
 * Relative imports only, for the reason given at the top of middleware.ts.
 */
import { BDE_HOST, BDE_PREFIX } from "./static-sites";

export const ELK_HOST = "listingkit.beckharrisdesign.com";
export const ESP_HOST = "estatesaleplanner.beckharrisdesign.com";

interface OwnHost {
  /** The labs path the experiment is served under. */
  prefix: string;
  /** Its official address. */
  host: string;
  /** Hosts that serve it already, left alone. */
  serves: readonly string[];
  /**
   * Whether the path keeps the prefix on the own host. Estate Sale Planner's does:
   * its phone cookie, manifest scope and links all live under /estate-sale-planner.
   */
  keepPrefix: boolean;
  /**
   * Whether a file (a path whose last segment has a dot) keeps the prefix. The
   * listing kit's host rewrites pages but serves its files from public/ at their
   * full path; Best Day Ever's host serves its built files from its root.
   */
  filesKeepPrefix: boolean;
}

export const OWN_HOSTS: readonly OwnHost[] = [
  { prefix: BDE_PREFIX, host: BDE_HOST, serves: [BDE_HOST], keepPrefix: false, filesKeepPrefix: false },
  {
    prefix: "/etsy-listing-kit",
    host: ELK_HOST,
    serves: [ELK_HOST, "etsy-listing-kit.vercel.app"],
    keepPrefix: false,
    filesKeepPrefix: true,
  },
  { prefix: "/estate-sale-planner", host: ESP_HOST, serves: [ESP_HOST], keepPrefix: true, filesKeepPrefix: true },
];

/** The production deploy, as Vercel tells the build. */
export const isProductionDeploy = () => process.env.NEXT_PUBLIC_VERCEL_ENV === "production";

const under = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);

/**
 * The official address for a labs-path page, or null when the request should be
 * served where it is. `host` is the request's Host header.
 */
export function ownHostAddress(url: URL, host: string, production = isProductionDeploy()): string | null {
  // On an experiment's own host its paths are its own (the planner prefixes everything).
  if (!production || OWN_HOSTS.some((own) => own.serves.includes(host))) return null;
  for (const own of OWN_HOSTS) {
    if (!under(url.pathname, own.prefix)) continue;
    if (under(url.pathname, `${own.prefix}/api`)) return null;
    const file = url.pathname.slice(url.pathname.lastIndexOf("/") + 1).includes(".");
    const keep = own.keepPrefix || (file && own.filesKeepPrefix);
    const path = keep ? url.pathname : url.pathname.slice(own.prefix.length) || "/";
    return `https://${own.host}${path}${url.search}`;
  }
  return null;
}
