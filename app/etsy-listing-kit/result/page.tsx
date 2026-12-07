'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import styles from '../elk.module.css';
import { track, trackAdsConversion } from '../../../lib/etsy-listing-kit/analytics';
import { PRICE_CENTS } from '../../../lib/etsy-listing-kit/config';

const priceLabel = `$${(PRICE_CENTS / 100).toFixed(PRICE_CENTS % 100 ? 2 : 0)}`;

interface OrderImage { id: string; label: string; url: string; }
interface KitText {
  suggestedTitle: string;
  tags: string[];
  altTexts: { rank: number; alt: string }[];
}

function ResultInner() {
  const params = useSearchParams();
  const orderId = params.get('order');
  const [status, setStatus] = useState<string>('loading');
  const [images, setImages] = useState<OrderImage[] | null>(null);
  // Listing-kit orders only; null on upload-era orders AND when the composer
  // didn't run (kitText unavailable) — the two render differently below.
  const [kitText, setKitText] = useState<KitText | null>(null);
  const [isListingKit, setIsListingKit] = useState(false);
  const [listingTitle, setListingTitle] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  // E8 (02.27 legend): does paste-ready deliver? Copy actions are the signal.
  const copyBlock = async (block: string, text: string) => {
    track('copy_clicked', { block });
    try { await navigator.clipboard.writeText(text); setCopied(block); } catch { /* clipboard unavailable */ }
  };
  const [error, setError] = useState<string | null>(null);
  // Landed-on-result → fulfilled. This is the post-payment wait the buyer feels.
  const arrivedAt = useRef<number>(performance.now());

  const poll = useCallback(async () => {
    if (!orderId) { setError('Missing order reference.'); return; }
    try {
      const res = await fetch(`/etsy-listing-kit/api/order?order=${encodeURIComponent(orderId)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Lookup failed');
      setStatus(json.status);
      if (json.images) setImages(json.images);
      if ('kitText' in json || json.isListingKit) { setIsListingKit(true); setKitText(json.kitText ?? null); }
      if (json.listingTitle) setListingTitle(json.listingTitle);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load your order.');
    }
  }, [orderId]);

  // Poll until fulfilled (webhook fulfils just after payment).
  useEffect(() => {
    poll();
    const done = ['fulfilled', 'refunded', 'failed'];
    const t = setInterval(() => { if (!done.includes(status)) poll(); }, 3000);
    return () => clearInterval(t);
  }, [poll, status]);

  useEffect(() => {
    if (status === 'fulfilled') {
      track('result_delivered', { wait_ms: Math.round(performance.now() - arrivedAt.current) });
      if (orderId) trackAdsConversion(orderId);
    }
    if (status === 'refunded' || status === 'failed') {
      track('processing_failed', { status, wait_ms: Math.round(performance.now() - arrivedAt.current) });
    }
  }, [status, orderId]);

  const ready = status === 'fulfilled' && images;
  const covered = status === 'refunded' || status === 'failed';

  return (
    <main className={styles.kit}>
      <header className={styles.header}>
        {/* #360: the wordmark is the way back to the start — a buyer who wants a
            second set had no route out of this page. */}
        <Link href="/etsy-listing-kit" className={`${styles.logo} ${styles.logoLink}`}
              onClick={() => track('restart_clicked', { from: 'result_header' })}>
          Etsy Listing Kit
        </Link>
        {orderId && <span className={styles.headerNote}>order #{orderId.slice(0, 8)}</span>}
      </header>

      <section className={styles.hero}>
        {error ? (
          <>
            <h1 className={styles.h1}>We hit a snag</h1>
            <p className={styles.sub}>{error} If you paid, your download link is also in your email, or reply to your receipt and we&rsquo;ll sort it.</p>
          </>
        ) : covered ? (
          <>
            <h1 className={styles.h1}>Something went wrong, and you&rsquo;re covered</h1>
            <p className={styles.sub}>
              Your payment went through, but we hit a snag building your images and couldn&rsquo;t finish. We&rsquo;ve automatically refunded you in full; nothing for you to do. Reply to your receipt if you&rsquo;d like to try again.
            </p>
          </>
        ) : ready ? (
          <>
            <h1 className={styles.h1}>{isListingKit ? 'Your kit is ready' : 'Your photos are ready'}</h1>
            <p className={styles.sub}>
              Everything is ready to download. The link is in your inbox too and works for 7 days.
            </p>
          </>
        ) : (
          <>
            <h1 className={styles.h1}>Putting your set together…</h1>
            <p className={styles.sub}>
              {isListingKit ? (
                <>
                  Payment confirmed. We&rsquo;re building your kit
                  {listingTitle ? <> from <strong>{listingTitle}</strong></> : null}: reading the listing,
                  writing its brief, re-editing your photos, and putting together your cards, title, tags, and
                  alt text. Usually under a minute; the page updates itself. Feel free to close it; we&rsquo;ll
                  email your link.
                </>
              ) : (
                <>Payment confirmed. This usually takes under a minute. The page will update itself. Feel free to close it; we&rsquo;ll email your link.</>
              )}
            </p>
          </>
        )}
      </section>

      {ready && (
        <section className={styles.previewSection} style={{ gridTemplateColumns: '1fr' }}>
          <div style={{ textAlign: 'center', marginBottom: 8 }}>
            <a className={styles.primaryWide} href={`/etsy-listing-kit/api/download?order=${encodeURIComponent(orderId!)}`}
               style={{ display: 'inline-block', textDecoration: 'none' }} download
               onClick={() => track('download_clicked', { kind: 'zip' })}>
              ⬇ Download everything (.zip)
            </a>
          </div>
          <div className={styles.grid}>
            {images!.map((img) => (
              <a key={img.id} className={styles.gridCell} href={img.url} download={`${img.id}.jpg`} style={{ textDecoration: 'none' }}
                 onClick={() => track('download_clicked', { kind: 'single', image_id: img.id })}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.url} alt={img.label} className={styles.gridImg} />
                <div className={styles.gridLabel}>⬇ {img.label}</div>
              </a>
            ))}
          </div>
        </section>
      )}

      {ready && isListingKit && (
        <section className={styles.previewSection} style={{ gridTemplateColumns: '1fr' }}>
          {kitText ? (
            <>
              <div className={styles.identCard}>
                <div className={styles.identTitle}>Your title, ready for Shop Manager</div>
                <p style={{ margin: '6px 0 4px' }}>{kitText.suggestedTitle}</p>
                <div className={styles.gridLabel}>{kitText.suggestedTitle.length} / 140 characters</div>
                <button type="button" className={styles.againBtn} onClick={() => copyBlock('title', kitText.suggestedTitle)}>
                  {copied === 'title' ? 'Copied' : 'Copy title'}
                </button>
              </div>
              <div className={styles.identCard}>
                <div className={styles.identTitle}>{kitText.tags.length} tags</div>
                <p style={{ margin: '6px 0 4px' }}>{kitText.tags.join(', ')}</p>
                <button type="button" className={styles.againBtn} onClick={() => copyBlock('tags', kitText.tags.join(', '))}>
                  {copied === 'tags' ? 'Copied' : 'Copy all tags'}
                </button>
              </div>
              <div className={styles.identCard}>
                <div className={styles.identTitle}>Alt text, one per image</div>
                {kitText.altTexts.map((a) => (
                  <p key={a.rank} style={{ margin: '6px 0 0' }}>{a.rank}. {a.alt}</p>
                ))}
                <button type="button" className={styles.againBtn}
                        onClick={() => copyBlock('alt', kitText.altTexts.map((a) => `${a.rank}. ${a.alt}`).join('\n'))}>
                  {copied === 'alt' ? 'Copied' : 'Copy all alt text'}
                </button>
              </div>
            </>
          ) : (
            <div className={styles.identCard}>
              <div className={styles.identTitle}>Title, tags &amp; alt text</div>
              <p style={{ margin: '6px 0 4px' }}>
                These aren&rsquo;t available for this order. Your images and template are all here,
                and we&rsquo;re on the hook for the text. Reply to your email and we&rsquo;ll sort it.
              </p>
            </div>
          )}
        </section>
      )}

      {ready && (
        <section className={styles.againWrap}>
          <hr className={styles.againRule} />
          <p className={styles.againLead}>Got another design?</p>
          <p className={styles.againSub}>
            Preview its six mockups free. Same {priceLabel}, about a minute.
          </p>
          <Link href="/etsy-listing-kit" className={styles.againBtn}
                onClick={() => track('restart_clicked', { from: 'result_cta' })}>
            Make another mockup set
          </Link>
        </section>
      )}
    </main>
  );
}

export default function ResultPage() {
  return (
    <Suspense fallback={null}>
      <ResultInner />
    </Suspense>
  );
}
