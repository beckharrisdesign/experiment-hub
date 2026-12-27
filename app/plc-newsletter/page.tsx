import { redirect } from "next/navigation";
import { BLOG_HOME } from "@/lib/plc-newsletter/config";

/** Nothing to see at the bare address: the signup starts on the blog. */
export default function PlcNewsletterHome() {
  redirect(BLOG_HOME);
}
