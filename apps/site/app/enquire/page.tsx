import { getProducts } from "../../src/lib/catalogue";
import { EnquiryForm } from "../../src/components/enquiry-form";
export const metadata = {
  title: "Send an enquiry",
  alternates: { canonical: "/enquire" },
};
export const dynamic = "force-dynamic";
export default async function Enquire({
  searchParams,
}: {
  searchParams: Promise<{ product?: string }>;
}) {
  const products = await getProducts();
  const { product } = await searchParams;
  return (
    <section className="mx-auto max-w-3xl px-5 pb-24 pt-8 sm:px-8">
      <div className="mb-10 rounded-[28px] bg-[#fffbf4] py-5 text-center">
        <h1 className="brand-font mt-4 text-4xl font-bold">Send an enquiry</h1>
      </div>
      <EnquiryForm
        products={products}
        initialProduct={products.find((p) => p.slug === product)?.id ?? ""}
      />
    </section>
  );
}
