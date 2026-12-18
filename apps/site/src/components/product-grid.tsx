"use client";
import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { money, type Product } from "@naptime/shared";
import { PhotoPlaceholder } from "./photo-placeholder";
import { QuickMessageLinks } from "./quick-message-links";
export function ProductGrid({ products }: { products: Product[] }) {
  const [category, setCategory] = useState("All prints");
  const categories = [
    "All prints",
    ...new Set(products.map((p) => p.category)),
  ];
  const visible = products.filter(
    (p) => category === "All prints" || p.category === category,
  );
  return (
    <section
      id="products"
      className="collection shell"
      aria-labelledby="collection-title"
    >
      <div className="collection-heading">
        <h2 id="collection-title">Our prints</h2>
        <QuickMessageLinks compact />
      </div>
      {products.length > 0 ? (
        <>
          <div className="collection-toolbar">
            <div className="category-tabs" aria-label="Product categories">
              {categories.map((c) => (
                <button
                  key={c}
                  aria-pressed={c === category}
                  onClick={() => setCategory(c)}
                >
                  {c}
                </button>
              ))}
            </div>
            <span className="product-count" aria-live="polite">
              {visible.length} {visible.length === 1 ? "product" : "products"}
            </span>
          </div>
          <div className="product-grid">
            {visible.map((p) => (
              <a
                key={p.id}
                href={`/products/${p.slug}`}
                className="product-card"
              >
                <div className="product-photo">
                  {p.images[0] ? (
                    <img
                      src={p.images[0].url}
                      alt={p.images[0].alt}
                      width={600}
                      height={750}
                      loading="lazy"
                    />
                  ) : (
                    <PhotoPlaceholder name={p.name} />
                  )}
                  {p.availability === "Temporarily unavailable" && (
                    <span className="availability-label">Unavailable</span>
                  )}
                  <span className="product-arrow" aria-hidden>
                    <ArrowUpRight size={20} />
                  </span>
                </div>
                <div className="product-info">
                  <p className="product-category">{p.category}</p>
                  <h3>{p.name}</h3>
                  <p className="product-price">
                    {p.priceMode === "quote"
                      ? "Message for a quote"
                      : `${p.priceMode === "from" ? "From " : ""}${money(p.priceCents ?? 0)}`}
                  </p>
                </div>
              </a>
            ))}
          </div>
        </>
      ) : (
        <div className="empty-collection">
          <h3>Products coming soon</h3>
          <a
            className="button-secondary"
            href="https://www.instagram.com/naptimeprintingco/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Visit Instagram <ArrowUpRight size={16} />
          </a>
        </div>
      )}
    </section>
  );
}
