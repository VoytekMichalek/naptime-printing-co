import { useState } from "react";
import { createPortal } from "react-dom";
import { useMutation } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowDownUp,
  CalendarDays,
  ChevronDown,
  Columns3,
  GripVertical,
  List,
  Printer,
} from "lucide-react";
import {
  handover,
  awaitingPayment,
  isCompleted,
  money,
  workStage,
  stageLabel,
  readyForHandover,
  type OrderSummary,
} from "@naptime/shared";
import { queryClient, send } from "../../lib/api";
import { duration } from "../../lib/printTime";
import { dateLabel } from "../../lib/dates";
import { ErrorState } from "../../components/ui/primitives";
import { boardStages, byDueDate, overdue, sortOrders } from "./orderList";
import { Stage } from "./OrderRow";
import { useBoardDrag, type Drop } from "./useBoardDrag";
import { MoveCard, type Move } from "./MoveCard";
import "./kanban.css";

export function ViewSwitch({ board }: { board: boolean }) {
  const [params, setParams] = useSearchParams();
  return (
    <div role="group" aria-label="Order view" className="order-views">
      {["Kanban", "List"].map((label, i) => {
        const Icon = i ? List : Columns3;
        return (
          <button
            key={label}
            aria-pressed={board === (i === 0)}
            onClick={() => {
              const next = new URLSearchParams(params);
              if (i) next.set("view", "list");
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

const shortDate = new Intl.DateTimeFormat("en-AU", {
  day: "numeric",
  month: "short",
  timeZone: "Australia/Brisbane",
});

function DueDate({ order, day }: { order: OrderSummary; day: string }) {
  const date = order.dueDate;
  if (!date) return <span>No due date</span>;
  const late = overdue(order, day);
  const year = date.slice(0, 4);
  const label =
    date === day
      ? "Today"
      : shortDate.format(new Date(date)) +
        (year === day.slice(0, 4) ? "" : " " + year);
  return (
    <time dateTime={date} title={dateLabel(date)} data-overdue={late}>
      <CalendarDays size={14} />
      <span className="sr-only">{late ? "Overdue" : "Due"} </span>
      {label}
    </time>
  );
}

function amount(o: OrderSummary) {
  if (o.stage === "Enquiry") return money(o.totalCents) + " est.";
  if (o.balanceCents > 0) return money(o.balanceCents) + " owing";
  if (o.balanceCents < 0) return money(-o.balanceCents) + " credit";
  return money(o.totalCents) + " paid";
}

export function CardDetails({
  order: o,
  day,
}: {
  order: OrderSummary;
  day: string;
}) {
  const completed = isCompleted(o);
  const progress = [];
  if (o.stage === "Approved") {
    if (o.vinylCut) progress.push("Vinyl cut");
    if (o.partialPrints) progress.push("Partially printed");
    else if (o.printedCount) {
      const units = o.items.reduce((sum, item) => sum + item.quantity, 0);
      progress.push(o.printedCount + "/" + units + " printed");
    }
  }
  return (
    <Link
      to={"/orders/" + o.id + (completed ? "?view=completed" : "")}
      draggable={false}
      className="board-details"
    >
      <strong>{o.customer.name}</strong>
      <ul className="board-items">
        {o.items.map((item, i) => (
          <li key={i}>
            <span>{item.quantity}×</span> <span>{item.description}</span>
          </li>
        ))}
      </ul>
      {workStage(o) === readyForHandover && (
        <p className="mt-2 text-xs font-semibold text-[#126466]">
          {o.fulfilment === "pickup" ? "Pickup" : "Shipping"}
        </p>
      )}
      {(progress.length > 0 || o.printWork.minutes > 0) && (
        <div className="board-progress">
          {progress.length > 0 && <span>{progress.join(" · ")}</span>}
          {o.printWork.minutes > 0 && (
            <span className="inline-flex items-center gap-1">
              <Printer size={14} className="shrink-0" />
              <span>
                {duration(o.printWork.minutes)}{" "}
                <span className="sr-only">printing </span>left
                {o.printWork.unknownUnits ? " + unknown" : ""}
              </span>
            </span>
          )}
        </div>
      )}
      <div className="board-meta">
        {o.stage === handover ? (
          o.fulfilmentDate ? (
            <time dateTime={o.fulfilmentDate}>
              <CalendarDays size={14} />
              <span>
                {o.fulfilment === "pickup" ? "Picked up" : "Shipped"}{" "}
              </span>
              {dateLabel(o.fulfilmentDate)}
            </time>
          ) : (
            <span>Date unknown</span>
          )
        ) : (
          <DueDate order={o} day={day} />
        )}
        <span className="font-semibold text-[#41394f] tabular-nums">
          {amount(o)}
        </span>
      </div>
    </Link>
  );
}

export function Kanban({
  rows,
  day,
  filter,
  filtered,
}: {
  rows: OrderSummary[];
  day: string;
  filter: string;
  filtered: boolean;
}) {
  const [dialog, setDialog] = useState<Move>();
  const [message, setMessage] = useState("");
  const [params, setParams] = useSearchParams();
  const manual = params.get("sort") === "manual";
  const stages = boardStages.filter(
    (s) => !filter || filter === "active" || s === filter,
  );
  const waiting = rows
    .filter(awaitingPayment)
    .sort((a, b) => sortOrders(a, b, "fulfilmentDate", true));
  const ranked = [...rows].sort(
    manual
      ? (a, b) =>
          (a.boardPosition ?? Number.MAX_SAFE_INTEGER) -
          (b.boardPosition ?? Number.MAX_SAFE_INTEGER)
      : byDueDate,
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
            : " moved to " +
              (destination.stage === handover && order.balanceCents > 0
                ? "Awaiting payment"
                : stageLabel(destination.stage))),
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
    if (!manual) {
      if (destination.stage === workStage(order))
        return setMessage(
          "Choose Manual priority to drag cards within a stage.",
        );
      return open(order, { stage: destination.stage, placement: "after" });
    }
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
    <div className="kanban" data-manual={manual}>
      <div className="board-tools">
        {stages.length > 0 && (
          <label className="relative inline-flex min-h-11 items-center font-semibold text-[#684ba7]">
            <ArrowDownUp
              size={16}
              className="pointer-events-none absolute left-1"
            />
            <select
              aria-label="Sort Kanban"
              className="min-h-11 cursor-pointer appearance-none rounded-lg bg-transparent pr-6 pl-7 hover:bg-[#f7f5fc]"
              value={manual ? "manual" : "due"}
              onChange={(e) => {
                const next = new URLSearchParams(params);
                if (e.target.value === "manual") next.set("sort", "manual");
                else next.delete("sort");
                setMessage("");
                setParams(next, { replace: true });
              }}
            >
              <option value="due">Due date</option>
              <option value="manual">Manual priority</option>
            </select>
            <ChevronDown
              size={15}
              className="pointer-events-none absolute right-1"
            />
          </label>
        )}
        <p role="status">
          {move.isPending
            ? "Saving…"
            : message ||
              (rows.length && !stages.length
                ? "Handed over, oldest first. Record the remaining balance to complete an order."
                : rows.length
                  ? manual
                    ? "Drag cards to set priority. Tap the grip for more options."
                    : "Earliest due first. Tap the grip to change stage."
                  : filtered
                    ? "No matching orders"
                    : "No active orders. Find pickups and shipments in Completed.")}
        </p>
      </div>
      {!dialog && move.error && <ErrorState error={move.error} />}
      {waiting.length > 0 && (
        <section className="awaiting-payment" aria-label="Awaiting payment">
          <h2>
            <Stage stage="Awaiting payment" /> {waiting.length}
          </h2>
          <div className="lane-cards">
            {waiting.map((order) => (
              <article
                className="board-card"
                key={order.id}
                aria-label={order.reference}
              >
                <CardDetails order={order} day={day} />
              </article>
            ))}
          </div>
        </section>
      )}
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
              aria-label={stageLabel(stage)}
              className="board-lane"
              data-over={drag.over?.stage === stage}
            >
              <h2>
                <Stage stage={stage} label={stageLabel(stage)} />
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
                      manual && drag.over?.anchorId === order.id
                        ? drag.over.placement
                        : undefined
                    }
                    {...drag.handlers(order, move.isPending)}
                  >
                    <button
                      className="board-grip"
                      aria-label={"Move " + order.reference}
                      aria-keyshortcuts={
                        manual ? "ArrowUp ArrowDown" : undefined
                      }
                      aria-disabled={move.isPending}
                      title={
                        manual
                          ? "Drag to move, or use the up and down arrow keys"
                          : "Change stage"
                      }
                      onClick={() => {
                        if (!move.isPending)
                          open(order, {
                            stage: workStage(order),
                            placement: "after",
                          });
                      }}
                      onKeyDown={(e) => {
                        if (
                          manual &&
                          (e.key === "ArrowUp" || e.key === "ArrowDown")
                        ) {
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
            <strong>{drag.dragging.customer.name}</strong>
          </div>,
          document.body,
        )}
      {dialog && (
        <MoveCard
          move={dialog}
          cards={manual ? column(workStage(dialog.order)) : undefined}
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
