import type { Metadata } from "next";
import kit from "../elk.module.css";
import styles from "./photo-size.module.css";
import SellerChoice from "./seller-choice";
import { PHOTO_SIZE_PAGE_OPEN } from "../../../lib/etsy-listing-kit/config";
import {
  ANSWER_ROWS,
  DISAGREEMENT,
  HEADLINE,
  OTHER_SIZES,
  SOURCES,
  SOURCES_READ_ON,
  formatReadOn,
  photoSizeMetadata,
} from "../../../lib/etsy-listing-kit/photo-size";

/** Indexable while open; noindex once burst 4's decision rule closes it (3.7). */
export const metadata: Metadata = photoSizeMetadata(PHOTO_SIZE_PAGE_OPEN);

/**
 * Etsy listing photo sizes, from Etsy's own pages (change elk-photo-size-page).
 * Served at listingkit.beckharrisdesign.com/etsy-photo-size. The answer comes
 * first and carries no price (design decision 1); the kit is offered only to
 * the sellers it can serve, in section 2.
 */
export default function PhotoSizePage() {
  return (
    <main className={kit.kit}>
      <header className={`${kit.header} ${styles.header}`}>
        <span className={kit.logo}>Etsy Listing Kit</span>
      </header>

      <div className={styles.column}>
        <section className={styles.answer} aria-labelledby="answer-heading">
          <h1 id="answer-heading" className={styles.h1}>
            {HEADLINE}
          </h1>
          <p className={styles.lede}>
            What Etsy asks for, from Etsy&rsquo;s own pages. Sources read{" "}
            {formatReadOn(SOURCES_READ_ON)}.
          </p>
          <ul className={styles.rows}>
            {ANSWER_ROWS.map((row) => (
              <li key={row.label} className={styles.row}>
                <div className={styles.rowTop}>
                  <span className={styles.rowLabel}>{row.label}</span>
                  <a
                    className={styles.source}
                    href={row.source}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Etsy source for ${row.label} (opens in a new tab)`}
                  >
                    Etsy ↗
                  </a>
                </div>
                <p className={styles.rowText}>{row.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <SellerChoice />

        <section className={styles.sources} aria-labelledby="sources-heading">
          <h2 id="sources-heading" className={styles.h2}>
            Where these figures come from
          </h2>
          <div className={styles.sourceGrid}>
            {SOURCES.map((s) => (
              <article key={s.url} className={styles.sourceCard}>
                <h3 className={styles.sourceTitle}>{s.title}</h3>
                <ul className={styles.points}>
                  {s.points.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
                <a
                  className={styles.source}
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Read on Etsy ↗
                </a>
              </article>
            ))}
          </div>
          <aside
            role="note"
            className={styles.disagree}
            aria-labelledby="disagree-heading"
          >
            <h3 id="disagree-heading" className={styles.disagreeTitle}>
              Where Etsy&rsquo;s pages disagree
            </h3>
            <p className={styles.disagreeText}>{DISAGREEMENT}</p>
          </aside>
          <p className={styles.other}>{OTHER_SIZES}</p>
        </section>
      </div>

      <footer className={styles.footer}>
        Etsy Listing Kit is not affiliated with Etsy, Inc.
      </footer>
    </main>
  );
}
