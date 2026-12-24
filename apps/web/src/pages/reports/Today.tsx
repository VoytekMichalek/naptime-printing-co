import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Banknote, ChevronRight, Printer } from "lucide-react";
import {
  awaitingPayment,
  awaitingVinyl,
  confirmed,
  handover,
  money,
  offsetDate,
  readyForHandover,
  stageLabel,
  statusLabel,
  sum,
  workStage,
  type ReportData,
  type ReportOrder,
} from "@naptime/shared";
import { usePageState } from "../../components/StudioScreen";
import { dateLabel } from "../../lib/dates";
import { estimate, missingEstimates, pipeline } from "../../lib/printTime";
import { PaymentDialog } from "../finances/Entries";
import { outstanding } from "../orders/orderList";
import { Drill, orderRow } from "./parts";
import "./today.css";

const shortDate = new Intl.DateTimeFormat("en-AU", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
function date(value: string, day: string) {
  return value.slice(0, 4) === day.slice(0, 4)
    ? shortDate.format(new Date(value))
    : dateLabel(value);
}
const byDeadline = (a: ReportOrder, b: ReportOrder) =>
  (a.dueDate ?? "z").localeCompare(b.dueDate ?? "z") ||
  a.opened.localeCompare(b.opened);
const priority = (o: ReportOrder) =>
  awaitingPayment(o) ? 0 : workStage(o) === readyForHandover ? 1 : 2;
function paymentOrder(a: ReportOrder, b: ReportOrder) {
  return (
    priority(a) - priority(b) ||
    (awaitingPayment(a)
      ? (a.fulfilmentDate ?? "z").localeCompare(b.fulfilmentDate ?? "z")
      : byDeadline(a, b)) ||
    b.balanceCents - a.balanceCents
  );
}

function TodayLabel({ day, title }: { day: string; title: string }) {
  return (
    <div className="today-label">
      <h2>{title}</h2>
      <span>All dates · {dateLabel(day)}</span>
    </div>
  );
}

function Queue({
  choices,
  mode,
  onChange,
  records,
  empty,
  name,
  footer,
}: {
  choices: readonly (readonly [string, number])[];
  mode: string;
  onChange: (name: string) => void;
  records: ReactNode[];
  empty: string;
  name: string;
  footer?: ReactNode;
}) {
  const [expanded, setExpanded] = usePageState(name + "-expanded", false);
  return (
    <section className="follow-ups" aria-label={name}>
      <div className="queue-tabs" role="group" aria-label={name + " filters"}>
        {choices.map(([label, count]) => (
          <button
            key={label}
            aria-pressed={label === mode}
            onClick={() => {
              onChange(label);
              setExpanded(false);
            }}
          >
            {label} <span>{count}</span>
          </button>
        ))}
      </div>
      {!records.length ? (
        <p className="queue-empty">{empty}</p>
      ) : (
        <ul>{records.slice(0, expanded ? undefined : 3)}</ul>
      )}
      <div className="queue-footer">
        {footer}
        {records.length > 3 && (
          <button
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? "Show less" : "Show all " + records.length}{" "}
            <ChevronRight size={15} />
          </button>
        )}
      </div>
    </section>
  );
}

type Props = { data: ReportData; day: string };
export function Balances({ data, day }: Props) {
  const [payment, setPayment] = useState("");
  const balances = data.orders.filter(outstanding).sort(paymentOrder);
  const [mode, setMode] = usePageState<string>("balance-view", "All orders");
  const unpaid = balances.filter((o) => o.balanceCents === o.totalCents);
  const partial = balances.filter((o) => o.balanceCents < o.totalCents);
  const visible =
    mode === "Unpaid" ? unpaid : mode === "Part paid" ? partial : balances;
  const groups = ["Handed over", "Ready", "In production"].map((label, i) => {
    const orders = balances.filter((o) => priority(o) === i);
    return { label, orders, amount: sum(orders, (o) => o.balanceCents) };
  });
  return (
    <div className="report-today">
      <section className="today-summary">
        <TodayLabel day={day} title="Customers owe you" />
        <div className="balance-total">
          <strong>{money(sum(balances, (o) => o.balanceCents))}</strong>
          <span>
            {balances.length} {balances.length === 1 ? "order" : "orders"}
          </span>
        </div>
        <div className="stage-meter" aria-hidden="true">
          {groups.map(({ label, amount }) => (
            <span key={label} style={{ flexGrow: amount }} />
          ))}
        </div>
        <div className="stage-counts balance-groups">
          {groups.map(({ label, orders, amount }) => (
            <Drill
              key={label}
              detail={{
                title: label,
                description: "Remaining customer balances across all dates.",
                rows: orders.map((o) => ({
                  ...orderRow(o),
                  value: money(o.balanceCents),
                })),
              }}
            >
              <span>{label}</span>
              <strong>{money(amount)}</strong>
            </Drill>
          ))}
        </div>
      </section>
      <Queue
        name="Payment follow-up"
        choices={[
          ["All orders", balances.length],
          ["Unpaid", unpaid.length],
          ["Part paid", partial.length],
        ]}
        mode={mode}
        onChange={setMode}
        empty={
          !balances.length
            ? "No customer balances to collect."
            : mode === "Part paid"
              ? "No part-paid orders."
              : "No unpaid orders."
        }
        records={visible.map((o) => (
          <li key={o.id}>
            <Link to={"/orders/" + o.id} className="queue-row">
              <span className="queue-person">
                <strong>{o.customer}</strong>
                <small>
                  {o.reference} ·{" "}
                  {awaitingPayment(o)
                    ? (o.fulfilment === "pickup" ? "Picked up" : "Shipped") +
                      (o.fulfilmentDate
                        ? " " + date(o.fulfilmentDate, day)
                        : "")
                    : statusLabel(o)}
                </small>
              </span>
              <strong>{money(o.balanceCents)}</strong>
            </Link>
            <button
              className="record"
              aria-label={
                "Record payment for " + o.customer + " " + o.reference
              }
              onClick={() => setPayment(o.id)}
            >
              <Banknote size={17} />
              <span>Record</span>
            </button>
          </li>
        ))}
      />
      {payment && (
        <PaymentDialog initialOrderId={payment} close={() => setPayment("")} />
      )}
    </div>
  );
}

export function Production({ data, day }: Props) {
  const [mode, setMode] = usePageState("deadlines", "All jobs");
  const open = data.orders
    .filter((o) => confirmed(o) && o.stage !== handover)
    .sort(byDeadline);
  const work = pipeline(open);
  const week = offsetDate(day, 6);
  const late = open.filter((o) => o.dueDate && o.dueDate < day);
  const due = open.filter(
    (o) => o.dueDate && o.dueDate >= day && o.dueDate <= week,
  );
  const enquiries = data.orders.filter((o) => o.stage === "Enquiry");
  const unpaid = data.orders.filter(awaitingPayment).sort(paymentOrder);
  const stages = ["Design", "Approved", awaitingVinyl, readyForHandover].map(
    (stage) => ({
      label: stageLabel(stage),
      orders: open.filter((o) => workStage(o) === stage),
    }),
  );
  const visible =
    mode === "Overdue" ? late : mode === "Next 7 days" ? due : open;
  return (
    <div className="report-today">
      <section className="today-summary">
        <TodayLabel day={day} title="Production today" />
        <strong className="open-count">
          {open.length} {open.length === 1 ? "order" : "orders"} in progress
        </strong>
        <div className="work-time">
          <Printer size={16} /> Print time left <b>{estimate(work)}</b>
        </div>
        {work.unknownUnits > 0 && (
          <p className="text-xs">{missingEstimates(work.unknownUnits)}</p>
        )}
        <div className="stage-meter" aria-hidden="true">
          {stages.map(({ label, orders }) => (
            <span key={label} style={{ flexGrow: orders.length }} />
          ))}
        </div>
        <div className="stage-counts">
          {stages.map(({ label, orders }) => (
            <Drill
              key={label}
              detail={{
                title: label,
                description: "Earliest due first.",
                rows: orders.map(orderRow),
              }}
            >
              <span>{label}</span>
              <strong>{orders.length}</strong>
            </Drill>
          ))}
        </div>
      </section>
      <Queue
        name="Production deadlines"
        choices={[
          ["All jobs", open.length],
          ["Overdue", late.length],
          ["Next 7 days", due.length],
        ]}
        mode={mode}
        onChange={setMode}
        empty={
          mode === "All jobs"
            ? "No confirmed jobs in production."
            : mode === "Overdue"
              ? "No overdue jobs."
              : "Nothing due in the next seven days."
        }
        records={visible.map((o) => (
          <li key={o.id}>
            <Link to={"/orders/" + o.id} className="queue-row">
              <span
                className="queue-date"
                data-late={!!o.dueDate && o.dueDate < day}
              >
                {!o.dueDate
                  ? "No date"
                  : o.dueDate === day
                    ? "Today"
                    : date(o.dueDate, day)}
                {o.dueDate && o.dueDate < day && <small>Overdue</small>}
              </span>
              <span className="queue-person">
                <strong>{o.customer}</strong>
                <small>
                  {o.reference} · {o.items[0]?.name}
                  {o.items.length > 1 && " +" + (o.items.length - 1)}
                </small>
              </span>
              <span className="queue-stage">{statusLabel(o)}</span>
              <ChevronRight size={16} />
            </Link>
          </li>
        ))}
        footer={
          <>
            <Drill
              detail={{
                title: "Enquiries",
                description: "Waiting for confirmation.",
                rows: enquiries.map(orderRow),
              }}
            >
              Enquiries ({enquiries.length})
            </Drill>
            {unpaid.length > 0 && (
              <Drill
                detail={{
                  title: "Awaiting payment",
                  description: "Handed over with money owing.",
                  rows: unpaid.map((o) => ({
                    ...orderRow(o),
                    value: money(o.balanceCents),
                  })),
                }}
              >
                Awaiting payment ({unpaid.length})
              </Drill>
            )}
          </>
        }
      />
    </div>
  );
}
