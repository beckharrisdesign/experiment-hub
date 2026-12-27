"use client";

import { useEffect, useRef } from "react";
import { Button } from "@beckharrisdesign/mvds";
import { LOGO_MARK, PAGE_ROWS, SITE_NAME, type FloralMix } from "@/lib/plc-newsletter/brand";
import { BLOG_HOME, PRIVACY_POLICY } from "@/lib/plc-newsletter/config";

interface ScreenProps {
  heading: string;
  /** Which florals stand on the footer. */
  florals: FloralMix;
  /** Shown beside the words on a computer, and under them on a phone. */
  beside?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * One step of the signup: the blog's black header, words from the top left,
 * a row of florals, and the black footer they stand on. When the step changes,
 * the heading takes focus so a screen reader says what happened.
 */
export default function Screen({ heading, florals, beside, children }: ScreenProps) {
  const title = useRef<HTMLHeadingElement>(null);
  const shown = useRef(heading);
  useEffect(() => {
    if (shown.current === heading) return;
    shown.current = heading;
    title.current?.focus();
  }, [heading]);

  const row = PAGE_ROWS[florals];
  return (
    <div className="plc-page">
      <header className="plc-header plc-soil">
        {LOGO_MARK ? (
          // eslint-disable-next-line @next/next/no-img-element -- a small mark, drawn at its own size
          <img src={LOGO_MARK} alt="" width={39} height={40} />
        ) : null}
        <p className="plc-type plc-name">{SITE_NAME}</p>
      </header>
      <main className="plc-main">
        <div className={beside ? "plc-top plc-beside" : "plc-top"}>
          <div className="plc-words">
            <h1 ref={title} tabIndex={-1} className="plc-type plc-title outline-none">
              {heading}
            </h1>
            {children}
          </div>
          {beside}
        </div>
        <div aria-hidden className={row ? "plc-row" : undefined} style={row ? { backgroundImage: `url(${row})` } : undefined} />
      </main>
      <footer className="plc-footer plc-soil">
        <p className="plc-type plc-small">© {SITE_NAME}</p>
        <nav aria-label="Blog" className="plc-links">
          <Button asChild variant="link" className="px-0 font-semibold">
            <a href={BLOG_HOME}>Blog</a>
          </Button>
          <Button asChild variant="link" className="px-0 font-semibold">
            <a href={PRIVACY_POLICY}>Privacy Policy</a>
          </Button>
        </nav>
      </footer>
    </div>
  );
}
