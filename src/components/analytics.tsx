"use client";

import { Analytics as VercelAnalytics, type BeforeSendEvent } from "@vercel/analytics/next";

/**
 * Page views only, with no secrets: reveal links carry their token in the path, and reset or
 * verify links carry one in the query, so the path token is masked and the query dropped.
 */
export function redact(event: BeforeSendEvent): BeforeSendEvent {
  const url = new URL(event.url);
  url.search = "";
  url.pathname = url.pathname.replace(/^\/r\/[^/]+/, "/r/[token]");
  return { ...event, url: url.toString() };
}

export function Analytics() {
  return <VercelAnalytics beforeSend={redact} />;
}
