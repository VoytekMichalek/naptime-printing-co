const timeZone = "Australia/Brisbane";
const dateFormat = new Intl.DateTimeFormat("en-AU", {
  timeZone,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const timeFormat = new Intl.DateTimeFormat("en-AU", {
  timeZone,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});
export function dateLabel(value: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value))
    return value.split("-").reverse().join("/");
  return dateFormat.format(new Date(value));
}
export function timestamp(value: string) {
  return dateLabel(value) + " · " + timeFormat.format(new Date(value));
}
export function entryLabel({
  kind,
  amountCents,
}: {
  kind: string;
  amountCents: number;
}) {
  if (kind === "reversal")
    return amountCents > 0 ? "Refund reversed" : "Payment reversed";
  return kind === "refund" ? "Refund" : "Payment";
}
export function paymentNote(note: string) {
  return note.replace(
    /^Correction: reversal of entry dated (\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4})$/,
    (_, date: string) =>
      "Reverses entry from " + (date.includes("/") ? date : dateLabel(date)),
  );
}
export function activityDetail({
  action,
  detail,
}: {
  action: string;
  detail: string;
}) {
  if (action === "Postage expense")
    return detail.replace(/\d{4}-\d{2}-\d{2}$/, dateLabel);
  if (action === "Approval")
    return detail.replace(
      /( v\d+ approved )(\d{4}-\d{2}-\d{2})\./,
      (_, prefix, date) => prefix + dateLabel(date) + ".",
    );
  if (action === "Payment" && detail.startsWith("reversal:"))
    return detail.replace(
      /Correction: reversal of entry dated .+$/,
      paymentNote,
    );
  return detail;
}
