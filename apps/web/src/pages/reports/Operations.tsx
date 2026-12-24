import { usePageState } from "../../components/StudioScreen";
import {
  handoverDays,
  money,
  sum,
  type Report,
  type ReportOrder,
} from "@naptime/shared";
import { Panel } from "../../components/ui/primitives";
import { dateLabel } from "../../lib/dates";
import { Drill, Ranking, Stat, orderRow, dateSpan, type Detail } from "./parts";
import { Trend } from "./Trend";

function products(orders: ReportOrder[], quantityFirst: boolean) {
  const grouped = new Map<
    string,
    {
      label: string;
      quantity: number;
      value: number;
      lines: Map<ReportOrder, { quantity: number; value: number }>;
    }
  >();
  for (const order of orders)
    for (const item of order.items) {
      const key =
        item.productId ?? "free-" + item.name.toLocaleLowerCase("en-AU");
      const row = grouped.get(key) ?? {
        label: item.name,
        quantity: 0,
        value: 0,
        lines: new Map(),
      };
      row.value += item.value;
      row.quantity += item.quantity;
      const line = row.lines.get(order) ?? { quantity: 0, value: 0 };
      line.quantity += item.quantity;
      line.value += item.value;
      row.lines.set(order, line);
      grouped.set(key, row);
    }
  return [...grouped.values()].map((r) => ({
    label: r.label,
    hint: r.quantity + (r.quantity === 1 ? " item" : " items"),
    metric: quantityFirst ? r.quantity : r.value,
    value: money(r.value),
    detail: {
      title: r.label,
      description: "Only this product’s share of each order, before postage.",
      rows: Array.from(r.lines, ([o, line]) => ({
        ...orderRow(o),
        note: o.reference + " · Qty " + line.quantity,
        value: money(line.value),
      })),
    },
  }));
}

function handoverDetail(
  orders: ReportOrder[],
  title: string,
  description: string,
): Detail {
  return {
    title,
    description,
    rows: orders.map((o) => ({
      ...orderRow(o),
      note:
        o.reference +
        " · " +
        (o.fulfilment === "pickup" ? "Picked up " : "Shipped ") +
        dateLabel(o.fulfilmentDate!),
      value: !o.dueDate
        ? "No due date"
        : o.fulfilmentDate! <= o.dueDate
          ? "On time"
          : "Late",
    })),
  };
}
const days = (n: number) => n + (n === 1 ? " day" : " days");

export function Operations({ report }: { report: Report }) {
  const [quantityFirst, setQuantityFirst] = usePageState(
    "rank-by-quantity",
    true,
  );
  const { current: c, prior: p } = report;
  const sources = new Map<string, ReportOrder[]>();
  for (const o of c.placed) {
    if (!sources.has(o.source)) sources.set(o.source, []);
    sources.get(o.source)!.push(o);
  }
  const period = dateSpan(c);
  const booked: Detail = {
    title: "New orders",
    description: period + " · Order totals include postage.",
    rows: c.placed.map(orderRow),
  };
  const completed = handoverDetail(
    c.completed,
    "Completed orders",
    period + " · Handed over and paid in full.",
  );
  const dated = c.handedOver.filter((o) => o.dueDate);
  const late = dated.filter((o) => o.fulfilmentDate! > o.dueDate!);
  const eligible = c.handedOver.filter((o) => handoverDays(o) !== null);
  const turnaround: Detail = {
    title: "Time to handover",
    description: period + " · Calendar days from entry to pickup or shipping.",
    rows: eligible.map((o) => ({
      ...orderRow(o),
      note:
        o.reference +
        " · " +
        dateLabel(o.opened) +
        " – " +
        dateLabel(o.fulfilmentDate!),
      value: days(handoverDays(o)!),
    })),
  };
  return (
    <>
      <div className="stat-grid ops-stats">
        <Stat
          title="New orders"
          value={c.placed.length}
          prior={p.placed.length}
          action={booked}
        />
        <Stat
          title="Completed"
          value={c.completed.length}
          prior={p.completed.length}
          action={completed}
        />
        <Stat
          title="On time"
          value={c.rate}
          prior={p.rate}
          format={(n) => n + "%"}
          unit=" pts"
          action={handoverDetail(
            dated,
            "On-time handovers",
            period + " · Only jobs with a due date.",
          )}
        />
        <Stat
          title="Avg. turnaround"
          value={c.turnaround}
          prior={p.turnaround}
          format={days}
          reverse
          action={turnaround}
        />
      </div>
      <Trend ops report={report} />
      <div className="report-pair">
        <Panel className="report-breakdown">
          <h2>Order value</h2>
          <p className="report-caption">
            New confirmed orders, including postage
          </p>
          <Drill detail={booked}>
            <span className="flex-1">Total booked</span>
            <strong>{money(c.booked)}</strong>
          </Drill>
          <dl className="report-lines">
            <div>
              <dt>Average order</dt>
              <dd>{c.avgOrder === null ? "—" : money(c.avgOrder)}</dd>
            </div>
            <div>
              <dt>Items ordered</dt>
              <dd>{c.units}</dd>
            </div>
          </dl>
        </Panel>
        <Panel className="report-breakdown">
          <h2>Delivery performance</h2>
          <p className="report-caption">
            All handovers by date, including unpaid jobs
          </p>
          <Drill detail={handoverDetail(c.handedOver, "Handovers", period)}>
            <span className="flex-1">Shipped or picked up</span>
            <strong>{c.handedOver.length}</strong>
          </Drill>
          <Drill detail={handoverDetail(late, "Late handovers", period)}>
            <span className="flex-1">Late</span>
            <strong className={late.length ? "negative" : ""}>
              {late.length}
            </strong>
          </Drill>
          <Drill
            detail={handoverDetail(dated, "Handovers with due dates", period)}
          >
            <span className="flex-1">On time with a due date</span>
            <strong>{c.due ? c.onTime + " of " + c.due : "—"}</strong>
          </Drill>
        </Panel>
        <Ranking
          title="Top products"
          caption="Items on new orders, excluding postage"
          list={products(c.placed, quantityFirst)}
          controls={
            <div
              className="trend-mode"
              role="group"
              aria-label="Rank products by"
            >
              <button
                aria-pressed={quantityFirst}
                onClick={() => setQuantityFirst(true)}
              >
                Quantity
              </button>
              <button
                aria-pressed={!quantityFirst}
                onClick={() => setQuantityFirst(false)}
              >
                Value
              </button>
            </div>
          }
        />
        <Ranking
          title="Where orders came from"
          caption="New orders by source and total value"
          list={[...sources.entries()].map(([label, orders]) => ({
            label,
            metric: orders.length,
            hint: orders.length + (orders.length === 1 ? " order" : " orders"),
            value: money(sum(orders, (o) => o.totalCents)),
            detail: {
              title: label,
              description: period,
              rows: orders.map(orderRow),
            },
          }))}
        />
      </div>
    </>
  );
}
