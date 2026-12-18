import type { PrintWork } from "@naptime/shared";

type Line = { printed: boolean; partialQuantity: number; quantity: number };

export function printedQuantity(item: Line) {
  return item.printed ? item.quantity : item.partialQuantity;
}

// Use the current product estimate even for orders placed before it was added.
export function printWork(
  stage: string,
  items: (Line & {
    partialPercent: number;
    product: { printMinutes: number | null } | null;
  })[],
): PrintWork {
  const work = { minutes: 0, remainingUnits: 0, unknownUnits: 0 };
  if (stage !== "Design" && stage !== "Approved") return work;
  for (const item of items) {
    const units = item.quantity - printedQuantity(item);
    work.remainingUnits += units;
    const minutes = item.product?.printMinutes;
    if (minutes == null) work.unknownUnits += units;
    else work.minutes += minutes * (units * 100 - item.partialPercent);
  }
  work.minutes /= 100;
  return work;
}
