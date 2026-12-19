import { useState } from "react";
import { createPortal } from "react-dom";
import { useMutation } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { CalendarDays, Columns3, GripVertical, List } from "lucide-react";
import {
  money,
  workStage,
  statusLabel,
  readyForHandover,
  type OrderSummary,
} from "@naptime/shared";
import { queryClient, send } from "../../lib/api";
import { duration } from "../../lib/printTime";
import { dateLabel } from "../../lib/dates";
import { ErrorState } from "../../components/ui/primitives";
import { boardStages, overdue } from "./orderList";
import { Stage } from "./OrderRow";
import { useBoardDrag, type Drop } from "./useBoardDrag";
import { MoveCard, type Move } from "./MoveCard";
import "./kanban.css";

export function ViewSwitch({ board }: { board: boolean }) {
  const [params, setParams] = useSearchParams();
  return (
    <div role="group" aria-label="Order view" className="order-views">
      {["List", "Kanban"].map((label, i) => {
        const Icon = i ? Columns3 : List;
        return (
          <button
            key={label}
            aria-pressed={board === Boolean(i)}
            onClick={() => {
              const next = new URLSearchParams(params);
              if (i) next.set("view", "kanban");
              else next.delete("view");
              setParams(next, { replace: true });
            }}
          >
            <Icon size={16} />
            {label}
          </button>
        );
      })}
    </div>
  );
}

function CardDetails({ order: o, day }: { order: OrderSummary; day: string }) {
  return (
    <Link
      to={"/orders/" + o.id + "?view=kanban"}
      draggable={false}
      className="board-details"
    >
      <span className="text-xs font-bold text-[#704eaa]">{o.reference}</span>
      <strong className="block text-base">{o.customer.name}</strong>
      {workStage(o) === readyForHandover && (
        <span className="text-xs font-semibold text-[#126466]">
          {statusLabel(o)}
        </span>
      )}
      <ul className="my-2 space-y-1 text-[13px]">
        {o.items.map((item, i) => (
          <li key={i}>
            {item.quantity} × {item.description}
          </li>
        ))}
      </ul>
      {o.stage === "Approved" &&
        (o.vinylCut || o.printedCount > 0 || o.partialPrints > 0) && (
          <p className="mb-2 text-xs font-semibold text-[#337361]">
            {o.vinylCut && "Vinyl cut · "}
            {o.partialPrints
              ? "Partially printed"
              : o.printedCount +
                "/" +
                o.items.reduce((count, item) => count + item.quantity, 0) +
                " printed"}
          </p>
        )}
      {o.printWork.minutes > 0 && (
        <p className="mb-2 text-xs font-semibold text-[#884577]">
          {duration(o.printWork.minutes)} printing left
          {o.printWork.unknownUnits ? " + unknown" : ""}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#eeebf3] pt-2 text-xs">
        <span
          className={
            "inline-flex items-center gap-1 " +
            (overdue(o, day)
              ? "font-semibold text-[#b64656]"
              : "text-[#70667e]")
          }
        >
          <CalendarDays size={14} />{" "}
          {o.dueDate ? dateLabel(o.dueDate) : "No due date"}
        </span>
        <span className="font-semibold">
          {o.stage === "Enquiry"
            ? money(o.totalCents) + " est."
            : o.balanceCents > 0
              ? money(o.balanceCents) + " owing"
              : o.paymentStatus}
        </span>
      </div>
    </Link>
  );
}

export function Kanban({
  rows,
  day,
  filter,
}: {
  rows: OrderSummary[];
  day: string;
  filter: string;
}) {
  const [dialog, setDialog] = useState<Move>();
  const [message, setMessage] = useState("");
  const stages = boardStages.filter((s) => !filter || s === filter);
  // Unranked orders keep the API's newest-first order below prioritised cards.
  const ranked = [...rows].sort(
    (a, b) =>
      (a.boardPosition ?? Number.MAX_SAFE_INTEGER) -
      (b.boardPosition ?? Number.MAX_SAFE_INTEGER),
  );
  const column = (stage: string) =>
    ranked.filter((o) => workStage(o) === stage);
  const move = useMutation({
    mutationFn: ({ order, destination, ...fields }: Move) =>
      send(
        "/admin/orders/" + order.id + "/board",
        { ...destination, ...fields, version: order.version },
        "PUT",
      ),
    onSuccess: (_, { order, destination }) => {
      setDialog(undefined);
      setMessage(
        order.reference +
          (workStage(order) === destination.stage
            ? " priority saved"
            : " moved to " + destination.stage),
      );
    },
    onSettled: () =>
      queryClient.invalidateQueries({
        predicate: (q) => q.queryKey[0] !== "me",
      }),
  });
  function open(order: OrderSummary, destination: Drop) {
    move.reset();
    setDialog({ order, destination });
  }
  function drop(order: OrderSummary, destination: Drop) {
    if (move.isPending) return;
    if (destination.stage !== workStage(order)) return open(order, destination);
    const items = column(workStage(order));
    const remaining = items.filter((i) => i.id !== order.id);
    const index = remaining.findIndex((i) => i.id === destination.anchorId);
    if (
      index < 0 ||
      items.indexOf(order) === index + Number(destination.placement === "after")
    )
      return;
    setMessage("");
    move.mutate({ order, destination });
  }
  function shift(order: OrderSummary, direction: number) {
    const items = column(workStage(order));
    const neighbour =
      items[items.findIndex((i) => i.id === order.id) + direction];
    if (neighbour)
      drop(order, {
        stage: workStage(order),
        anchorId: neighbour.id,
        placement: direction < 0 ? "before" : "after",
      });
  }
  const drag = useBoardDrag(drop);
  return (
    <div className="kanban">
      <p className="board-tools" role="status">
        {move.isPending
          ? "Saving…"
          : message ||
            (rows.length
              ? "Drag cards to set priority. Tap the grip for more options."
              : "No active orders to show. Find pickups and shipments in Completed.")}
      </p>
      {!dialog && move.error && <ErrorState error={move.error} />}
      <div
        className="board-track"
        role="region"
        aria-label="Order board"
        aria-busy={move.isPending}
      >
        {stages.map((stage) => {
          const cards = column(stage);
          return (
            <section
              key={stage}
              data-lane={stage}
              aria-label={stage}
              className="board-lane"
              data-over={drag.over?.stage === stage}
            >
              <h2>
                <Stage stage={stage} />
                <span>{cards.length}</span>
              </h2>
              <div className="lane-cards">
                {!cards.length && <p className="empty-lane">No orders</p>}
                {cards.map((order) => (
                  <article
                    key={order.id}
                    className="board-card"
                    aria-label={order.reference}
                    data-card={order.id}
                    data-dragging={drag.dragging?.id === order.id}
                    data-drop={
                      drag.over?.anchorId === order.id
                        ? drag.over.placement
                        : undefined
                    }
                    {...drag.handlers(order, move.isPending)}
                  >
                    <button
                      className="board-grip"
                      aria-label={"Move " + order.reference}
                      aria-keyshortcuts="ArrowUp ArrowDown"
                      aria-disabled={move.isPending}
                      title="Drag to move, or use the up and down arrow keys"
                      onClick={() => {
                        if (!move.isPending)
                          open(order, {
                            stage: workStage(order),
                            placement: "after",
                          });
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                          e.preventDefault();
                          shift(order, e.key === "ArrowUp" ? -1 : 1);
                        }
                      }}
                    >
                      <GripVertical size={20} />
                    </button>
                    <CardDetails order={order} day={day} />
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </div>
      {drag.dragging &&
        createPortal(
          <div ref={drag.ghost} className="drag-ghost" aria-hidden>
            <strong>{drag.dragging.reference}</strong> ·{" "}
            {drag.dragging.customer.name}
          </div>,
          document.body,
        )}
      {dialog && (
        <MoveCard
          move={dialog}
          cards={column(workStage(dialog.order))}
          close={() => {
            if (!move.isPending) {
              setDialog(undefined);
              move.reset();
            }
          }}
          save={(input) => move.mutate(input)}
          pending={move.isPending}
          error={move.error}
        />
      )}
    </div>
  );
}
