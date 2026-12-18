import type { PrintWork } from "@naptime/shared";

export function duration(value: number) {
  const minutes = Math.ceil(value);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return minutes ? `${minutes}m` : "0h";
  return `${hours}h` + (rest ? ` ${rest}m` : "");
}

export function estimate(work: PrintWork) {
  return work.unknownUnits && work.unknownUnits === work.remainingUnits
    ? "No estimate"
    : duration(work.minutes);
}

export function missingEstimates(count: number) {
  return `${count} ${count === 1 ? "unit" : "units"} without a time`;
}

export function pipeline(orders: { printWork: PrintWork }[]): PrintWork {
  const total = { minutes: 0, remainingUnits: 0, unknownUnits: 0 };
  for (const { printWork } of orders) {
    // Keep hundredths of a minute exact until the whole queue is summed.
    total.minutes += Math.round(printWork.minutes * 100);
    total.remainingUnits += printWork.remainingUnits;
    total.unknownUnits += printWork.unknownUnits;
  }
  total.minutes /= 100;
  return total;
}
