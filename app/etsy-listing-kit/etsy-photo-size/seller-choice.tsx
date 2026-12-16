"use client";

import { useEffect, useState } from "react";
import kit from "../elk.module.css";
import styles from "./photo-size.module.css";
import {
  attributionFromLocation,
  track,
} from "../../../lib/etsy-listing-kit/analytics";
import { PRICE_CENTS } from "../../../lib/etsy-listing-kit/config";
import {
  SELLER_TYPES,
  kitHref,
  sellerType,
  type SellerTypeId,
} from "../../../lib/etsy-listing-kit/photo-size";

const PRICE = `$${PRICE_CENTS / 100}`;

/** What the offer asks the seller to upload, per choice. */
const UPLOAD_NOUN: Record<"prints" | "embroidery", string> = {
  prints: "the print or wall-art design you sell",
  embroidery: "the embroidery design you sell",
};

/**
 * Section 2: "What are you listing?" (design decision 3, Figma round 03).
 * Sends photo_size_view on arrival, which also stores the ad's tags for the
 * tab (attributionFromLocation), so the kit's checkout keeps them.
 */
export default function SellerChoice() {
  const [picked, setPicked] = useState<SellerTypeId | null>(null);

  useEffect(() => {
    track("photo_size_view", attributionFromLocation());
  }, []);

  function pick(id: SellerTypeId) {
    setPicked(id);
    track("seller_type_picked", {
      ...attributionFromLocation(),
      seller_type: id,
    });
  }

  const choice = picked ? sellerType(picked) : null;
  const type = choice?.productType ?? null;

  return (
    <section className={styles.choose} aria-labelledby="listing-question">
      <h2 id="listing-question" className={styles.h2}>
        What are you listing?
      </h2>
      {/* Native radios: one tab stop, arrow keys move and choose. */}
      <div
        role="radiogroup"
        aria-labelledby="listing-question"
        className={styles.chips}
      >
        {SELLER_TYPES.map((s) => (
          <label
            key={s.id}
            className={`${styles.chip} ${picked === s.id ? styles.chipOn : ""}`}
          >
            <input
              type="radio"
              name="seller-type"
              value={s.id}
              checked={picked === s.id}
              onChange={() => pick(s.id)}
              className={styles.chipInput}
            />
            {s.label}
          </label>
        ))}
      </div>

      <div aria-live="polite">
        {choice && type && picked !== "photographed" && (
          <section className={styles.offer} aria-labelledby="kit-offer">
            <span className={styles.offerEyebrow}>
              ETSY LISTING KIT · {PRICE}
            </span>
            <h3 id="kit-offer" className={styles.h3}>
              {choice.offerHeading}
            </h3>
            <p className={styles.offerText}>
              Upload {UPLOAD_NOUN[picked as "prints" | "embroidery"]} and get
              six square mockups at 2000 × 2000px, ready for Etsy. The kit needs
              the design file itself, uploaded on the next page.
            </p>
            <a
              className={`${kit.button} ${styles.offerButton}`}
              href={kitHref(type, window.location.hostname)}
              onClick={() =>
                track("kit_cta_click", {
                  ...attributionFromLocation(),
                  placement: "photo_size",
                  product_type: type,
                })
              }
            >
              Make my listing images
            </a>
          </section>
        )}
        {picked === "photographed" && (
          <p className={styles.notForYou}>
            Selling something you photograph? This kit isn&rsquo;t for you: it
            builds mockups from a design file. The sizes above are all you need.
          </p>
        )}
      </div>
    </section>
  );
}
