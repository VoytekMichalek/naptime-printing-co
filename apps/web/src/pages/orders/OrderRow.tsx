import { Link, useNavigate } from "react-router-dom";
import { ChevronRight, Image, MessageSquareText, Package } from "lucide-react";
import {
  awaitingVinyl,
  awaitingPayment,
  isCompleted,
  handover,
  money,
  readyForHandover,
  statusLabel,
  workStage,
  type OrderSummary,
} from "@naptime/shared";
import { dateLabel } from "../../lib/dates";
import { overdue } from "./orderList";

const tags: Record<string, string> = {
  Enquiry: "bg-[#fce9d9] text-[#994b23]",
  Design: "bg-[#eee5ff] text-[#7146b3]",
  Approved: "bg-[#e1eefc] text-[#2d6197]",
  [awaitingVinyl]: "bg-[#fff0ca] text-[#895817]",
  [readyForHandover]: "bg-[#d8f5f5] text-[#126466]",
  [handover]: "bg-[#dff6eb] text-[#157352]",
  "Awaiting payment": "bg-[#fff0d6] text-[#915716]",
  pickup: "bg-[#e1eefc] text-[#2d6197]",
  postage: "bg-[#d8f5f5] text-[#126466]",
  Cancelled: "bg-[#ececf2] text-[#665f70]",
};
export function Stage({
  stage,
  label = stage,
}: {
  stage: string;
  label?: string;
}) {
  return (
    <span
      className={
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold " +
        tags[stage]
      }
    >
      <span className="size-1.5 shrink-0 rounded-full bg-current opacity-80" />
      {label}
    </span>
  );
}
export function OrderStage({
  order,
}: {
  order: Parameters<typeof statusLabel>[0] & { vinylCut: boolean };
}) {
  return (
    <Stage
      stage={awaitingPayment(order) ? "Awaiting payment" : workStage(order)}
      label={
        order.vinylCut && order.stage === "Approved"
          ? "Cut · Print pending"
          : statusLabel(order)
      }
    />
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
  const completed = isCompleted(o);
  const path = "/orders/" + o.id + (completed ? "?view=completed" : "");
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
        <small className="[overflow-wrap:anywhere]">{o.source}</small>
      </td>
      <td className="items">
        <div
          className={`flex min-w-0 gap-2.5 ${o.items.length > 1 ? "items-start" : "items-center"}`}
        >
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
            {o.items.length ? (
              <ul className="space-y-1.5">
                {o.items.map((item, index) => (
                  <li key={index} className="flex items-baseline gap-1.5">
                    <span className="shrink-0 font-semibold tabular-nums text-[#70667e]">
                      {item.quantity} ×
                    </span>{" "}
                    <span className="min-w-0 [overflow-wrap:anywhere]">
                      {item.description}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              "No items"
            )}
            {(o.photoCount > 0 || o.noteCount > 0) && (
              <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#746c81]">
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
      {completed ? (
        <td className="due">
          <span className="mobile-label">Completed </span>
          {o.fulfilmentDate ? dateLabel(o.fulfilmentDate) : "Date unknown"}
        </td>
      ) : awaitingPayment(o) ? (
        <td className="due">
          {o.dueDate ? dateLabel(o.dueDate) : "No due date"}
          <small>
            {o.fulfilment === "pickup" ? "Picked up" : "Shipped"}
            {o.fulfilmentDate && " " + dateLabel(o.fulfilmentDate)}
          </small>
        </td>
      ) : (
        <td className="due">
          <span
            className={overdue(o, day) ? "font-semibold text-[#b64656]" : ""}
          >
            {o.dueDate ? dateLabel(o.dueDate) : "No due date"}
          </span>
          <small>
            {overdue(o, day) ? (
              <b className="font-semibold text-[#b64656]">Overdue · </b>
            ) : null}
            {o.fulfilment === "pickup" ? "Pickup" : "Postage"}
          </small>
        </td>
      )}
      <td className="stage">
        {completed ? (
          <Stage
            stage={handover}
            label={o.fulfilment === "pickup" ? "Picked up" : "Shipped"}
          />
        ) : (
          <OrderStage order={o} />
        )}
        {o.stage === "Approved" &&
          (o.printedCount > 0 || o.partialPrints > 0) && (
            <small className="text-[#674da5]">Partially printed</small>
          )}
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
