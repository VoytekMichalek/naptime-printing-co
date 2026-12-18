export const money = (cents: number) =>
  new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" }).format(
    cents / 100,
  );
export function toCents(value: string) {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value.trim()))
    throw new Error("Enter an amount with up to two decimal places");
  const [whole, part = ""] = value.trim().split(".");
  const amount = Number(whole) * 100 + Number(part.padEnd(2, "0"));
  if (!Number.isSafeInteger(amount) || amount > 100_000_000)
    throw new Error("Amount is too large");
  return amount;
}
export function totals(
  items: { quantity: number; unitPriceCents: number }[],
  postageCents: number,
  payments: { amountCents: number }[],
) {
  const totalCents = items.reduce(
    (sum, item) => sum + item.quantity * item.unitPriceCents,
    postageCents,
  );
  const paidCents = payments.reduce((sum, entry) => sum + entry.amountCents, 0);
  const balanceCents = totalCents - paidCents;
  return {
    totalCents,
    paidCents,
    balanceCents,
    paymentStatus:
      balanceCents < 0
        ? "Credit"
        : balanceCents === 0
          ? "Paid"
          : paidCents > 0
            ? "Part paid"
            : "Unpaid",
  };
}
