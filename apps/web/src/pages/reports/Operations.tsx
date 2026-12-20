import { CalendarCheck, Clock3, PackageCheck, ShoppingBag } from "lucide-react";
import {
  confirmed,
  handover,
  money,
  offsetDate,
  sum,
  awaitingVinyl,
  readyForHandover,
  workStage,
  stageLabel,
  type Report,
  type ReportData,
  type ReportOrder,
} from "@naptime/shared";
import { Panel } from "../../components/ui/primitives";
import { estimate, pipeline, missingEstimates } from "../../lib/printTime";
import { dateLabel } from "../../lib/dates";
import { Drill, Ranking, Stat, orderRow, dateSpan, type Detail } from "./parts";
import { Trend } from "./Trend";

function workload(data: ReportData, day: string) {
  const open = data.orders
    .filter((o) => confirmed(o) && o.stage !== handover)
    .sort((a, b) => (a.dueDate || "z").localeCompare(b.dueDate || "z"));
  const work = pipeline(open);
  const week = offsetDate(day, 6);
  const due = open.filter(
    (o) => o.dueDate && o.dueDate >= day && o.dueDate <= week,
  );
  const late = open.filter((o) => o.dueDate && o.dueDate < day);
  const enquiries = data.orders.filter((o) => o.stage === "Enquiry");
  const stages = ["Design", "Approved", awaitingVinyl, readyForHandover].map(
    (stage) =>
      [stageLabel(stage), open.filter((o) => workStage(o) === stage)] as const,
  );
  const groups = [
    ["Overdue", late],
    ["Due in the next 7 days", due],
    ["Enquiries", enquiries],
  ] as const;
  return (
    <Panel>
      <h2>Production today</h2>
      <p className="report-caption">
        All dates · {open.length} orders in progress
      </p>
      <p className="my-3 text-sm">
        Print time left · <strong>{estimate(work)}</strong>
        {work.unknownUnits > 0 && " · " + missingEstimates(work.unknownUnits)}
      </p>
      {stages.map(([label, orders]) => (
        <Drill
          key={label}
          detail={{
            title: label,
            description: "In progress, earliest due first.",
            rows: orders.map(orderRow),
          }}
        >
          <span className="flex-1">{label}</span>
          <strong>{orders.length}</strong>
        </Drill>
      ))}
      <div className="mt-2 border-t border-[#eee7f5] pt-2">
        {groups.map(([label, orders]) => (
          <Drill
            key={label}
            detail={{
              title: label,
              description:
                label === "Enquiries"
                  ? "Awaiting confirmation."
                  : "Open production orders as of " + dateLabel(day),
              rows: orders.map(orderRow),
            }}
          >
            <span
              className={
                "flex-1 font-semibold " +
                (label === "Overdue" && late.length ? "text-[#ad3955]" : "")
              }
            >
              {label}
            </span>
            <strong>{orders.length}</strong>
          </Drill>
        ))}
      </div>
    </Panel>
  );
}

function products(orders: ReportOrder[]) {
  const grouped = new Map<
    string,
    {
      label: string;
      quantity: number;
      metric: number;
      orders: Set<ReportOrder>;
    }
  >();
  for (const order of orders)
    for (const item of order.items) {
      const key =
        item.productId ?? "free-" + item.name.toLocaleLowerCase("en-AU");
      const row = grouped.get(key) ?? {
        label: item.name,
        quantity: 0,
        metric: 0,
        orders: new Set<ReportOrder>(),
      };
      row.metric += item.value;
      row.quantity += item.quantity;
      row.orders.add(order);
      grouped.set(key, row);
    }
  return [...grouped.values()].map((r) => ({
    label: r.label,
    hint: "× " + r.quantity,
    metric: r.metric,
    value: money(r.metric),
    detail: {
      title: r.label,
      description: "Orders containing this item, showing whole order totals.",
      rows: [...r.orders].map(orderRow),
    },
  }));
}

export function Operations({
  report,
  data,
  day,
}: {
  report: Report;
  data: ReportData;
  day: string;
}) {
  const { current: c, prior: p } = report;
  const sources = new Map<string, ReportOrder[]>();
  for (const o of c.placed) {
    if (!sources.has(o.source)) sources.set(o.source, []);
    sources.get(o.source)!.push(o);
  }
  const booked: Detail = {
    title: "New orders",
    description: dateSpan(c) + " · Order totals include postage.",
    rows: c.placed.map(orderRow),
  };
  const handovers: Detail = {
    title: "Completed orders",
    description: "Shipped or picked up · " + dateSpan(c),
    rows: c.completed.map((o) => ({
      ...orderRow(o),
      note: o.reference + " · " + dateLabel(o.fulfilmentDate!),
      value: !o.dueDate
        ? "No due date"
        : o.fulfilmentDate! <= o.dueDate
          ? "On time"
          : "Late",
    })),
  };
  return (
    <>
      <div className="stat-grid grid-cols-2 md:grid-cols-4">
        <Stat
          title="New orders"
          value={c.placed.length}
          prior={p.placed.length}
          icon={ShoppingBag}
          tone="bg-[#ece4ff] text-[#7251b2]"
        />
        <Stat
          title="Completed"
          value={c.completed.length}
          prior={p.completed.length}
          icon={PackageCheck}
          tone="bg-[#e2f6ed] text-[#218063]"
        />
        <Stat
          title="On time"
          value={c.rate}
          prior={p.rate}
          icon={CalendarCheck}
          tone="bg-[#e5efff] text-[#416fb4]"
          format={(n) => n + "%"}
          unit=" pts"
        />
        <Stat
          title="Avg. turnaround"
          value={c.turnaround}
          prior={p.turnaround}
          icon={Clock3}
          tone="bg-[#ffebdf] text-[#b4582c]"
          format={(n) => n + (n === 1 ? " day" : " days")}
          reverse
        />
      </div>
      <div className="report-main">
        <Trend ops report={report} />
        <Panel className="report-breakdown">
          <h2>Order breakdown</h2>
          <p className="report-caption">Confirmed work by date entered</p>
          <dl className="report-lines">
            <div>
              <dt>Order value incl. postage</dt>
              <dd>{money(c.booked)}</dd>
            </div>
            <div>
              <dt>Average order</dt>
              <dd>{c.avgOrder === null ? "—" : money(c.avgOrder)}</dd>
            </div>
            <div>
              <dt>Items ordered</dt>
              <dd>{c.units}</dd>
            </div>
            <div>
              <dt>On time with a due date</dt>
              <dd>{c.due ? c.onTime + " of " + c.due : "—"}</dd>
            </div>
          </dl>
          <Drill detail={booked}>
            <span className="flex-1">New orders</span>
            <strong>{c.placed.length}</strong>
          </Drill>
          <Drill detail={handovers}>
            <span className="flex-1">Completed orders</span>
            <strong>{c.completed.length}</strong>
          </Drill>
          <p className="report-caption">
            Turnaround runs from entry to handover. On-time rates use completed
            orders with a due date.
          </p>
        </Panel>
      </div>
      <div className="report-pair report-workload">
        {workload(data, day)}
        <div className="grid min-w-0 content-start gap-4">
          <Ranking
            title="Top products"
            caption="Items on new orders, ranked by value before postage"
            list={products(c.placed)}
          />
          <Ranking
            title="Where orders came from"
            caption="New orders by source and total value"
            list={[...sources.entries()].map(([label, orders]) => ({
              label,
              metric: orders.length,
              hint: "× " + orders.length,
              value: money(sum(orders, (o) => o.totalCents)),
              detail: {
                title: label,
                description: dateSpan(c),
                rows: orders.map(orderRow),
              },
            }))}
          />
        </div>
      </div>
    </>
  );
}
