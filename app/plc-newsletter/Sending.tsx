"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@beckharrisdesign/mvds";
import { SITE_NAME } from "@/lib/plc-newsletter/brand";
import { BLOG_HOME, SEND_PATH } from "@/lib/plc-newsletter/config";
import type { SendResult } from "@/lib/plc-newsletter/send-confirm";
import AddressForm from "./AddressForm";
import Screen from "./Screen";

interface SendingProps {
  /** The address they typed. Left out when it came from an old link, which may not be theirs. */
  address?: string;
  /** Which address the server should use: the one just typed, or the one in the link. */
  from: "address" | "link";
  /** Already answered, so there's nothing to ask: the email went out on an earlier load of this page. */
  answer?: SendResult;
}

const RESULTS: readonly SendResult[] = ["sent", "already-sent", "day-full", "failed"];

async function askToSend(from: SendingProps["from"]): Promise<SendResult> {
  try {
    const res = await fetch(SEND_PATH, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ from }),
    });
    const { result } = (await res.json()) as { result: SendResult };
    return RESULTS.includes(result) ? result : "failed";
  } catch {
    return "failed";
  }
}

/**
 * Asks for the confirm email once, then says what really happened. It never
 * says an email is coming until the server has sent one.
 */
export default function Sending({ address, from, answer }: SendingProps) {
  const [state, setState] = useState<SendResult | "asking">(answer ?? "asking");
  const [fixing, setFixing] = useState(false);
  const asked = useRef(answer !== undefined);

  const ask = useCallback(() => {
    setState("asking");
    askToSend(from).then(setState);
  }, [from]);

  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    askToSend(from).then(setState);
  }, [from]);

  if (state === "asking") {
    return (
      <Screen heading="Check your inbox" florals="waiting">
        <p className="plc-type plc-body" role="status">
          This takes a second.
        </p>
        <noscript>
          <p className="plc-type plc-body">This page needs JavaScript to send your email.</p>
        </noscript>
      </Screen>
    );
  }

  if (state === "failed") {
    return (
      <Screen heading="That didn’t send" florals="trouble">
        <p className="plc-type plc-body plc-narrow">
          Something broke on my side, so no email is on its way
          {address ? (
            <>
              {" "}
              to <strong className="font-semibold [overflow-wrap:anywhere]">{address}</strong>
            </>
          ) : null}
          . Your address wasn’t saved.
        </p>
        <div className="plc-control">
          <Button size="xl" className="font-semibold" onClick={ask}>
            Try again
          </Button>
        </div>
      </Screen>
    );
  }

  if (state === "day-full") {
    return (
      <Screen heading="Try again tomorrow" florals="trouble">
        <p className="plc-type plc-body plc-narrow">
          I can only send so many signup emails a day, and today’s are gone. No email is on its way, and your address
          wasn’t saved.
        </p>
        <div className="plc-control">
          <Button asChild size="xl" className="font-semibold">
            <a href={BLOG_HOME}>Back to the blog</a>
          </Button>
        </div>
      </Screen>
    );
  }

  const first = state === "sent";
  return (
    <Screen heading={first ? "Check your inbox" : "Look for the first email"} florals="waiting">
      {first ? (
        <p className="plc-type plc-body">
          Open the email I just sent and tap <strong className="font-semibold whitespace-nowrap">Yes, sign me up</strong>. No account, no
          password.
        </p>
      ) : (
        <p className="plc-type plc-body plc-narrow">
          I already sent today’s email to this address, so I won’t send a second. Search your inbox for{" "}
          <strong className="font-semibold">{SITE_NAME}</strong>, then check spam.
        </p>
      )}
      {address && fixing ? (
        <AddressForm button="Send it here" address={address}>
          <Button type="button" variant="link" className="px-0 font-semibold" onClick={() => setFixing(false)}>
            Cancel
          </Button>
        </AddressForm>
      ) : null}
      {address && !fixing ? (
        <div className="plc-group">
          <p className="plc-type plc-small">Sent to</p>
          <div className="plc-address">
            <p className="plc-type plc-h4">{address}</p>
            <div className="plc-control">
              <Button variant="link" className="px-0 font-semibold" onClick={() => setFixing(true)}>
                Wrong address? Fix it
              </Button>
            </div>
          </div>
        </div>
      ) : null}
      {first && !fixing ? (
        <p className="plc-type plc-small">
          Nothing after a few minutes? Look in your spam folder. The link works for 7 days.
        </p>
      ) : null}
    </Screen>
  );
}
