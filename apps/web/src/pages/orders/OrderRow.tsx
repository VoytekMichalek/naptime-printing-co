import { Link, useNavigate } from "react-router-dom";
import { ChevronRight, Image, MessageSquareText, Package } from "lucide-react";
import { money, type OrderSummary } from "@naptime/shared";
import { dateLabel } from "../../lib/dates";
import { overdue } from "./orderList";

const tags: Record<string, string> = {
  Enquiry: "bg-[#fce9d9] text-[#994b23]",
  Design: "bg-[#eee5ff] text-[#7146b3]",
  Approved: "bg-[#e1eefc] text-[#2d6197]",
  "Vinyl cut": "bg-[#ffe6d8] text-[#9d4d28]",
  Printed: "bg-[#fff0ca] text-[#895817]",
  "Shipped / Picked Up": "bg-[#dff6eb] text-[#157352]",
  Cancelled: "bg-[#ececf2] text-[#665f70]",
};
export function Stage({ stage, cut }: { stage: string; cut?: boolean }) {
  return (
    <span
      className={
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold " +
        tags[stage]
      }
    >
      <span className="size-1.5 shrink-0 rounded-full bg-current opacity-80" />
      {cut && stage === "Approved" ? "Cut · Print pending" : stage}
    </span>
  );
}
export function OrderRow({
  order: o,
  day,
}: {
  order: OrderSummary;
  day: string;
}) {
  const navigate = useNavigate();
  const path = "/orders/" + o.id;
  const first = o.items[0];
  const paymentColour =
    o.stage === "Enquiry"
      ? "text-[#84748e]"
      : o.paymentStatus === "Paid"
        ? "text-[#198161]"
        : o.paymentStatus === "Unpaid"
          ? "text-[#b74657]"
          : o.paymentStatus === "Credit"
            ? "text-[#4267a5]"
            : "text-[#a36112]";
  return (
    <tr
      className="group cursor-pointer transition-colors hover:bg-[#faf9ff] focus-within:bg-[#faf9ff]"
      onClick={(event) => {
        if (
          !(event.target as HTMLElement).closest("a") &&
          !window.getSelection()?.toString()
        )
          navigate(path);
      }}
    >
      <td className="number">
        <Link
          to={path}
          className="font-bold text-[#674da5] group-hover:underline underline-offset-4"
        >
          {o.reference}
        </Link>
        <small>{dateLabel(o.createdAt)}</small>
      </td>
      <td className="customer">
        <span className="block font-semibold [overflow-wrap:anywhere]">
          {o.customer.name}
        </span>
        <small>{o.source}</small>
      </td>
      <td className="items">
        <div className="flex min-w-0 items-center gap-2.5">
          {o.thumbnailId ? (
            <img
              loading="lazy"
              className="size-10 shrink-0 rounded-lg bg-[#f1eef7] object-cover"
              src={"/api/admin/media/" + o.thumbnailId}
              alt=""
            />
          ) : (
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#f4f2f8] text-[#8b809e]">
              <Package size={19} strokeWidth={1.6} />
            </span>
          )}
          <div className="min-w-0">
            <span
              className="line-clamp-2 [overflow-wrap:anywhere]"
              title={o.items
                .map((i) => i.quantity + " × " + i.description)
                .join(", ")}
            >
              {first ? first.quantity + " × " + first.description : "No items"}
            </span>
            {(o.items.length > 1 || o.photoCount > 0 || o.noteCount > 0) && (
              <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#746c81]">
                {o.items.length > 1 && <span>+{o.items.length - 1} more</span>}
                {o.noteCount > 0 && (
                  <span
                    className="inline-flex items-center gap-1"
                    aria-label={o.noteCount + " notes"}
                  >
                    <MessageSquareText size={13} />
                    {o.noteCount}
                  </span>
                )}
                {o.photoCount > 0 && (
                  <span
                    className="inline-flex items-center gap-1"
                    aria-label={o.photoCount + " photos"}
                  >
                    <Image size={13} />
                    {o.photoCount}
                  </span>
                )}
              </span>
            )}
          </div>
        </div>
      </td>
      <td className="due">
        <span className={overdue(o, day) ? "font-semibold text-[#b64656]" : ""}>
          {o.dueDate ? dateLabel(o.dueDate) : "No due date"}
        </span>
        <small>
          {overdue(o, day) ? (
            <b className="font-semibold text-[#b64656]">Overdue · </b>
          ) : null}
          {o.fulfilment === "pickup" ? "Pickup" : "Postage"}
        </small>
      </td>
      <td className="stage">
        <Stage stage={o.stage} cut={o.vinylCut} />
      </td>
      <td className="total tabular-nums">
        <span className="mobile-label">Total </span>
        {money(o.totalCents)}
      </td>
      <td className="balance tabular-nums">
        <span className="mobile-label">Balance </span>
        <span className="font-semibold">
          {o.stage === "Enquiry" ? "—" : money(o.balanceCents)}
        </span>
        <small className={"font-semibold " + paymentColour}>
          {o.stage === "Enquiry"
            ? o.totalCents
              ? "Estimate"
              : "Not priced"
            : o.paymentStatus}
        </small>
      </td>
      <td className="arrow text-[#9892a6]">
        <ChevronRight size={16} />
      </td>
    </tr>
  );
}
