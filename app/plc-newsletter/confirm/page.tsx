import type { Metadata } from "next";
import { cookies } from "next/headers";
import { SITE_NAME } from "@/lib/plc-newsletter/brand";
import { openLink } from "@/lib/plc-newsletter/token";
import { weeklyPost } from "@/lib/plc-newsletter/weekly-post";
import { LINK_COOKIE } from "@/lib/plc-newsletter/web";
import Confirming from "../Confirming";

export const metadata: Metadata = { title: `Finish signing up · ${SITE_NAME}` };

/** Loading this adds nobody. Only the page running in a browser does (Confirming). */
export default async function ConfirmPage() {
  const { state } = openLink((await cookies()).get(LINK_COOKIE)?.value);
  return <Confirming link={state} post={state === "good" ? await weeklyPost() : null} />;
}
