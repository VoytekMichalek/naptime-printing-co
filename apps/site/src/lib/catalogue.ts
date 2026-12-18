import "server-only";
import type { Product } from "@naptime/shared";
export function siteUrl() {
  const value = process.env.SITE_URL ?? "http://localhost:3017";
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol))
    throw new Error("Invalid SITE_URL");
  return url.origin;
}
function apiUrl() {
  return process.env.INTERNAL_API_URL ?? "http://127.0.0.1:4017";
}
export async function getProducts(): Promise<Product[]> {
  const response = await fetch(new URL("/api/public/products", apiUrl()), {
    next: { tags: ["catalogue"], revalidate: 60 },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error("Catalogue is temporarily unavailable");
  return response.json() as Promise<Product[]>;
}
export async function getProduct(slug: string): Promise<Product | null> {
  // Check publication on each direct product request, including after unpublishing.
  const response = await fetch(
    new URL("/api/public/products/" + encodeURIComponent(slug), apiUrl()),
    { cache: "no-store", signal: AbortSignal.timeout(5000) },
  );
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Product is temporarily unavailable");
  return response.json() as Promise<Product>;
}
