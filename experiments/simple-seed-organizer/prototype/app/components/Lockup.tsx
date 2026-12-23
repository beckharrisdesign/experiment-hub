import Link from "next/link";
import { LogoMark } from "./LogoMark";

/** The logo, name and "by Peace Love & Compost", as in the header and footer. */
export function Lockup() {
  return (
    <Link href="/" className="flex w-fit items-center gap-2">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary">
        <LogoMark className="size-8" />
      </span>
      <span className="flex flex-col">
        <span className="text-body leading-tight font-semibold whitespace-nowrap">
          Simple Seed Organizer
        </span>
        <span className="text-small leading-tight whitespace-nowrap">
          by Peace Love &amp; Compost
        </span>
      </span>
    </Link>
  );
}
