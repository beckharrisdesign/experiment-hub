import Link from "next/link";
import { notFound } from "next/navigation";
import { PLC_NEWS_PREFIX } from "@/lib/plc-newsletter/config";
import { SAMPLE_ADDRESS, SAMPLE_POST, samplesAllowed } from "@/lib/plc-newsletter/samples";
import Confirming from "../Confirming";
import Screen from "../Screen";
import Sending from "../Sending";

export const dynamic = "force-dynamic";

const STATES: Record<string, { name: string; page: React.ReactNode }> = {
  sent: { name: "Check your inbox", page: <Sending from="address" address={SAMPLE_ADDRESS} answer="sent" /> },
  "already-sent": { name: "Look for the first email", page: <Sending from="address" address={SAMPLE_ADDRESS} answer="already-sent" /> },
  failed: { name: "That didn’t send", page: <Sending from="address" address={SAMPLE_ADDRESS} answer="failed" /> },
  "day-full": { name: "Try again tomorrow", page: <Sending from="address" address={SAMPLE_ADDRESS} answer="day-full" /> },
  adding: { name: "Adding you now", page: <Confirming link="good" post={null} hold="good" /> },
  in: { name: "You’re in", page: <Confirming link="good" post={SAMPLE_POST} hold="in" /> },
  "in-no-post": { name: "You’re in, when the blog can’t be read", page: <Confirming link="good" post={null} hold="in" /> },
  expired: { name: "This link has expired", page: <Confirming link="expired" post={null} /> },
  broken: { name: "This link doesn’t work", page: <Confirming link="broken" post={null} /> },
};

interface StatesPageProps {
  searchParams: Promise<{ show?: string }>;
}

/** Every step of the signup on one list, for looking at (lib/plc-newsletter/samples.ts). */
export default async function StatesPage({ searchParams }: StatesPageProps) {
  if (!samplesAllowed()) notFound();
  const { show } = await searchParams;
  if (show && Object.hasOwn(STATES, show)) return STATES[show].page;
  return (
    <Screen heading="Every step of the signup" florals="waiting">
      <p className="plc-type plc-body">Made-up details. This list isn’t on the live site.</p>
      <ul className="plc-group">
        {Object.entries(STATES).map(([key, { name }]) => (
          <li key={key} className="plc-type plc-body">
            <Link href={`${PLC_NEWS_PREFIX}/states?show=${key}`} className="underline">
              {name}
            </Link>
          </li>
        ))}
        {[["confirm", "The confirm email"], ["weekly", "The weekly email"]].map(([key, name]) => (
          <li key={key} className="plc-type plc-body">
            <a href={`${PLC_NEWS_PREFIX}/states/email?show=${key}`} className="underline">
              {name}
            </a>
          </li>
        ))}
      </ul>
    </Screen>
  );
}
