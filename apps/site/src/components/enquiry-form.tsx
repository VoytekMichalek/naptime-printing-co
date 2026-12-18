"use client";
import { useRef, useState } from "react";
import type { Product } from "@naptime/shared";
import { enquirySchema } from "@naptime/shared";
import { Check, ArrowRight } from "lucide-react";
export function EnquiryForm({
  products,
  initialProduct,
}: {
  products: Product[];
  initialProduct: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reference, setReference] = useState("");
  const submission = useRef<string | null>(null);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    submission.current ??= crypto.randomUUID();
    const input = enquirySchema.safeParse({
      submissionId: submission.current,
      name: form.get("name"),
      email: form.get("email"),
      socialContact: form.get("socialContact"),
      productId: form.get("productId") || null,
      quantity: Number(form.get("quantity")),
      message: form.get("message"),
      preferredDate: form.get("preferredDate") || null,
      fulfilment: form.get("fulfilment"),
      website: form.get("website"),
    });
    if (!input.success) {
      setError(input.error.issues.map((i) => i.message).join(". "));
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/public/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input.data),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error ?? "Unable to submit. Please try again.");
      setReference(result.reference);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to submit. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (reference)
    return (
      <div
        className="rounded-[28px] border border-[#d8dfcd] bg-[#edf1e7] p-8 text-center sm:p-12"
        role="status"
      >
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-white text-[#647953]">
          <Check size={25} />
        </span>
        <h2 className="brand-font mt-5 text-3xl font-bold">Enquiry received</h2>
        <p className="mt-5 text-sm leading-7">
          We’ll reply using the contact details you provided.
        </p>
        <p className="my-6 rounded-xl bg-white/70 p-4 text-sm">
          Your enquiry reference: <strong>{reference}</strong>
        </p>
        <p className="text-xs leading-6 text-[#6c775f]">
          We’ll confirm the design, price and timing before you place an order.
        </p>
        <a href="/" className="button-primary mt-7">
          Back to our prints
          <ArrowRight size={15} />
        </a>
      </div>
    );
  const field = "grid gap-2 text-xs font-semibold";
  return (
    <form
      onSubmit={submit}
      className="grid gap-5 rounded-[28px] border border-[#e6ddd1] bg-white p-6 sm:p-9"
    >
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-[#fae5e5] p-4 text-sm text-[#8d3434]"
        >
          {error}
        </p>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <label className={field}>
          Your name
          <input
            className="form-input"
            name="name"
            autoComplete="name"
            required
            maxLength={120}
          />
        </label>
        <label className={field}>
          Email address
          <input
            className="form-input"
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
          />
        </label>
      </div>
      <label className={field}>
        Instagram handle or Facebook profile{" "}
        <span className="font-normal text-[#8d7e87]">
          Optional — if you’d prefer to chat there
        </span>
        <input
          className="form-input"
          name="socialContact"
          maxLength={500}
          placeholder="@yourname or profile link"
        />
      </label>
      <div className="grid gap-5 sm:grid-cols-[1fr_100px]">
        <label className={field}>
          Product
          <select
            className="form-input"
            name="productId"
            defaultValue={initialProduct}
          >
            <option value="">Something custom / general enquiry</option>
            {products
              .filter((p) => p.availability !== "Temporarily unavailable")
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        </label>
        <label className={field}>
          Quantity
          <input
            className="form-input"
            name="quantity"
            type="number"
            min={1}
            max={10000}
            defaultValue={1}
            required
          />
        </label>
      </div>
      <label className={field}>
        Personalisation details
        <textarea
          className="form-input min-h-36 resize-y"
          name="message"
          minLength={5}
          maxLength={6000}
          required
          placeholder="Names, colours and any other details"
        />
      </label>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className={field}>
          Preferred date{" "}
          <span className="font-normal text-[#8d7e87]">
            Optional — we’ll confirm availability
          </span>
          <input className="form-input" type="date" name="preferredDate" />
        </label>
        <label className={field}>
          How would you like to receive it?
          <select className="form-input" name="fulfilment">
            <option value="pickup">Pickup in Morningside</option>
            <option value="postage">Postage</option>
          </select>
        </label>
      </div>
      <div className="hidden" aria-hidden="true">
        <label>
          Website
          <input name="website" autoComplete="off" tabIndex={-1} />
        </label>
      </div>
      <p className="text-xs leading-6 text-[#82757d]">
        We’ll use your details to reply and arrange your order. Send reference
        photos through Instagram. No payment is taken here.
      </p>
      <button
        className="button-primary justify-center"
        type="submit"
        disabled={busy}
      >
        {busy ? "Sending…" : "Send enquiry"}
        <ArrowRight size={16} />
      </button>
    </form>
  );
}
