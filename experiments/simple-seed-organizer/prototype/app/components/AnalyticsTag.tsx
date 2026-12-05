"use client";

import { useEffect } from "react";
import { AW_ID } from "@/lib/analytics";
import { currentTrafficType, isProductionDeploy, trafficLabel } from "@/lib/traffic";

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

let started = false;

/**
 * Label the visit, then configure (instrument-from-day-one D11). `set` runs
 * before any `config`, so page views and automatic events carry the label
 * too. Ads is configured only on the production deploy.
 */
export function startTag(gaId: string | undefined): void {
  if (started) return;
  started = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag =
    window.gtag ||
    function gtag() {
      // gtag.js reads the Arguments object itself, not an array copy.
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments);
    };
  window.gtag("js", new Date());
  window.gtag("set", trafficLabel(currentTrafficType()));
  if (isProductionDeploy(window.location.hostname)) window.gtag("config", AW_ID);
  if (gaId) window.gtag("config", gaId);
}

/** Test hook: let a fresh test start the tag again. */
export function resetTagForTests(): void {
  started = false;
}

export interface AnalyticsTagProps {
  /** The app's own Analytics property; no Analytics config when unset. */
  gaId?: string;
}

export function AnalyticsTag({ gaId }: AnalyticsTagProps) {
  useEffect(() => startTag(gaId), [gaId]);
  return null;
}
