import type { MetadataRoute } from "next";

const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

/** Only marketing pages get indexed. /r/ stays fetchable so link-preview bots that obey robots.txt still build cards; its noindex header keeps it out of search. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/dashboard", "/groups/", "/settings", "/api/", "/dev/", "/verify-email", "/reset-password", "/forgot-password"] },
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
