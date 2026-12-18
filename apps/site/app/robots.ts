import type { MetadataRoute } from "next";
import { siteUrl } from "../src/lib/catalogue";
export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  return {
    rules:
      process.env.NODE_ENV === "production"
        ? {
            userAgent: "*",
            allow: "/",
            disallow: ["/admin", "/api", "/internal"],
          }
        : { userAgent: "*", disallow: "/" },
    sitemap: siteUrl() + "/sitemap.xml",
  };
}
