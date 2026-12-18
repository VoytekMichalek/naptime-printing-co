import type { MetadataRoute } from "next";
import { getProducts, siteUrl } from "../src/lib/catalogue";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await getProducts();
  return [
    ...["/", "/who-am-i", "/enquire"].map((path) => ({
      url: siteUrl() + path,
    })),
    ...products.map((p) => ({
      url: siteUrl() + "/products/" + p.slug,
      lastModified: p.updatedAt,
    })),
  ];
}
