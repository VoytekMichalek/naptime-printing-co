import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { money } from "@naptime/shared";
import { getProduct } from "../../../src/lib/catalogue";
import { Gallery } from "../../../src/components/gallery";
import { ContactActions } from "../../../src/components/contact-actions";
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProduct(slug);
  if (!p) notFound();
  return {
    title: p.name,
    description: p.description.slice(0, 160),
    alternates: { canonical: "/products/" + p.slug },
    openGraph: {
      title: p.name,
      description: p.description.slice(0, 160),
      images: p.images[0] ? [p.images[0].url] : [],
    },
  };
}
export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const p = await getProduct(slug);
  if (!p) notFound();
  return (
    <article className="mx-auto max-w-6xl px-5 pb-20 pt-5 sm:px-8">
      <a href="/" className="mb-8 inline-block text-xs text-[#8d7a85]">
        ← Back to our prints
      </a>
      <div className="grid gap-9 md:grid-cols-2 md:gap-16">
        <Gallery images={p.images} name={p.name} />
        <div className="rounded-[28px] bg-[#fffbf4] p-5 sm:p-7">
          <p className="eyebrow">
            {p.category} · {p.availability}
          </p>
          <h1 className="brand-font mt-4 text-4xl tracking-tight sm:text-5xl">
            {p.name}
          </h1>
          <p className="mt-5 text-xl font-semibold text-[#6e775c]">
            {p.priceMode === "quote"
              ? "Message for a quote"
              : `${p.priceMode === "from" ? "From " : ""}${money(p.priceCents ?? 0)}`}
          </p>
          <p className="my-7 whitespace-pre-line text-sm leading-7 text-[#746a72]">
            {p.description}
          </p>
          <div className="mb-8">
            {p.availability === "Temporarily unavailable" ? (
              <p className="rounded-2xl bg-[#f0e7e8] p-5 text-sm">
                Currently unavailable. Contact us on Instagram for availability.
              </p>
            ) : (
              <ContactActions name={p.name} slug={p.slug} />
            )}
          </div>
          {p.personalisation && (
            <div className="mb-6 rounded-2xl bg-[#f1ebf2] p-5">
              <h2 className="text-sm font-bold">Personalisation</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-6 text-[#746a72]">
                {p.personalisation}
              </p>
            </div>
          )}
          {p.turnaround && (
            <p className="mb-6 text-sm leading-6">
              <strong>Turnaround:</strong> {p.turnaround}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
