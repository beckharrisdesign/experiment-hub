"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Card, CardContent } from "@beckharrisdesign/mvds";
import { BLOG_HOME, CONFIRM_PATH } from "@/lib/plc-newsletter/config";
import type { WeeklyPost } from "@/lib/plc-newsletter/weekly-post";
import AddressForm from "./AddressForm";
import Screen from "./Screen";
import Sending from "./Sending";

type LinkState = "good" | "expired" | "broken";

interface ConfirmingProps {
  link: LinkState;
  /** This week's post for "You're in". Null when the blog couldn't be read. */
  post: WeeklyPost | null;
  /** Show this step and ask the server nothing (states/page.tsx, on previews only). */
  hold?: Step;
}

type Step = LinkState | "in" | "renewing";

async function finish(): Promise<Step> {
  try {
    const res = await fetch(CONFIRM_PATH, { method: "POST" });
    const { result } = (await res.json()) as { result: string };
    return result === "in" || result === "expired" || result === "broken" ? result : "good";
  } catch {
    // Stay where they are: the button tries again.
    return "good";
  }
}

/**
 * Where the confirm email's button lands (Figma 02.3, steps 4a to 4c). A good
 * link finishes by itself once this runs in a browser; the button is there for
 * when it doesn't.
 */
export default function Confirming({ link, post, hold }: ConfirmingProps) {
  const [step, setStep] = useState<Step>(hold ?? link);
  const started = useRef(hold !== undefined);
  const add = useCallback(() => void finish().then(setStep), []);

  useEffect(() => {
    if (link !== "good" || started.current) return;
    started.current = true;
    add();
  }, [link, add]);

  if (step === "renewing") return <Sending from="link" />;

  if (step === "in") {
    return (
      <Screen
        heading="You’re in"
        florals="in"
        beside={
          post ? (
            <Card className="gap-0 py-4 ring-0">
              <CardContent className="plc-group px-6">
                <p className="plc-type plc-small font-semibold">This week in the garden</p>
                <h2 className="plc-type plc-h4">{post.title}</h2>
                {post.summary ? <p className="plc-type plc-small">{post.summary}</p> : null}
                <div className="plc-control">
                  <Button asChild size="xl" className="font-semibold">
                    <a href={post.link}>Read this week’s post</a>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : undefined
        }
      >
        <p className="plc-type plc-body">
          I’ll email you about once a week with what to do in the garden, plus any new posts.
        </p>
        {post ? null : (
          <div className="plc-control">
            <Button asChild size="xl" className="font-semibold">
              <a href={BLOG_HOME}>Back to the blog</a>
            </Button>
          </div>
        )}
      </Screen>
    );
  }

  if (step === "expired") {
    return (
      <Screen heading="This link has expired" florals="trouble">
        <p className="plc-type plc-body plc-narrow">
          Links work for 7 days, and this one is older. I can send you a new one right now.
        </p>
        <div className="plc-control">
          <Button size="xl" className="font-semibold" onClick={() => setStep("renewing")}>
            Send me a new link
          </Button>
        </div>
      </Screen>
    );
  }

  if (step === "broken") {
    return (
      <Screen heading="This link doesn’t work" florals="trouble">
        <p className="plc-type plc-body plc-narrow">
          Part of it may be missing. Type your email and I’ll send a new one.
        </p>
        <AddressForm button="Send me a new link" />
      </Screen>
    );
  }

  return (
    <Screen heading="Adding you now" florals="waiting">
      <p className="plc-type plc-body plc-narrow">
        This takes a second. If the page doesn’t change, tap the button.
      </p>
      <noscript>
        <p className="plc-type plc-body">This page needs JavaScript to finish signing you up.</p>
      </noscript>
      <div className="plc-control">
        <Button size="xl" className="font-semibold" onClick={add}>
          Finish signing up
        </Button>
      </div>
    </Screen>
  );
}
