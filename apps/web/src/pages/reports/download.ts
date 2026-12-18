import type { Report } from "@naptime/shared";
import { dateLabel } from "../../lib/dates";

const aud = (n: number) => (n / 100).toFixed(2);
export function download(report: Report, operations: boolean) {
  const header = operations
    ? [
        "New orders",
        "Order value AUD",
        "Items ordered",
        "Completed",
        "On time",
        "Completed with due date",
        "On time %",
        "Average days to handover",
      ]
    : [
        "Payments AUD",
        "Refunds AUD",
        "Corrections AUD",
        "Money in AUD",
        "Paid supplies AUD",
        "Net cash flow AUD",
        "Running net AUD",
      ];
  const lines = report.series.map((s) => [
    dateLabel(s.from),
    dateLabel(s.to),
    ...(operations
      ? [
          s.placed.length,
          aud(s.booked),
          s.units,
          s.completed.length,
          s.onTime,
          s.due,
          s.rate,
          s.turnaround,
        ]
      : [
          s.payments,
          s.refunds,
          s.corrections,
          s.received,
          s.spent,
          s.net,
          s.running,
        ].map(aud)),
  ]);
  const csv = [["From", "To", ...header], ...lines]
    .map((row) => row.join(","))
    .join("\r\n");
  const link = document.createElement("a");
  link.download =
    [
      "naptime",
      operations ? "operations" : "cash-flow",
      report.current.from,
      report.current.to,
    ].join("-") + ".csv";
  link.href = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
  );
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
