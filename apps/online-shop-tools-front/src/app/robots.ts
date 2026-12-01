import type { MetadataRoute } from "next";

/** The landing page (exactly "/") is public; the admin panel behind it is never indexed. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/$", disallow: "/" } };
}
