import type { Metadata } from "next";
import { cookies } from "next/headers";
import { SITE_NAME } from "@/lib/plc-newsletter/brand";
import { openPending } from "@/lib/plc-newsletter/token";
import { ADDRESS_COOKIE } from "@/lib/plc-newsletter/web";
import AddressForm from "../AddressForm";
import Screen from "../Screen";
import Sending from "../Sending";

export const metadata: Metadata = { title: `Check your inbox · ${SITE_NAME}` };

/** Where the blog's footer form lands (Figma 02.3, steps 2 to 2d). */
export default async function CheckYourInboxPage() {
  const pending = openPending((await cookies()).get(ADDRESS_COOKIE)?.value);
  if (pending) return <Sending address={pending.email} from="address" answer={pending.sent ? "sent" : undefined} />;
  // Nothing waiting: the half hour passed, or what they typed wasn't an address.
  return (
    <Screen heading="Check your inbox" florals="waiting">
      <AddressForm button="Send it here" />
    </Screen>
  );
}
