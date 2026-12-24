import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import {
  money,
  receiptGroup,
  sum,
  type Report,
  type ReportData,
  type ReportSupply,
} from "@naptime/shared";
import { Panel } from "../../components/ui/primitives";
import { dateLabel } from "../../lib/dates";
import { Drill, Ranking, Stat, supplyRow, ledgerLink, dateSpan } from "./parts";
import { Trend } from "./Trend";

export function Cash({ report, data }: { report: Report; data: ReportData }) {
  const { current: c, prior: p } = report;
  const suppliers = new Map<string, ReportSupply[]>();
  const references = new Map(data.orders.map((o) => [o.id, o.reference]));
  for (const s of c.paid) {
    const key = s.supplier.toLocaleLowerCase("en-AU");
    if (!suppliers.has(key)) suppliers.set(key, []);
    suppliers.get(key)!.push(s);
  }
  function payments(kind: string) {
    return c.entries
      .filter(({ entry }) => receiptGroup(entry) === kind)
      .sort((a, b) => b.entry.date.localeCompare(a.entry.date))
      .map(({ order, entry }) => ({
        title: order.customer,
        note: order.reference + " · " + dateLabel(entry.date),
        value: money(entry.amountCents),
        to: "/orders/" + order.id + "?tab=payments",
      }));
  }
  function expense(s: ReportSupply) {
    const row = supplyRow(s);
    const reference = s.postageOrderId && references.get(s.postageOrderId);
    return reference ? { ...row, title: row.title + " · " + reference } : row;
  }
  const breakdown = [
    ["Customer payments", c.payments, payments("payment")],
    ["Refunds", c.refunds, payments("refund")],
    [
      "Supplies",
      c.postage - c.spent,
      c.paid.filter((s) => !s.postageOrderId).map(expense),
    ],
    [
      "Shipping costs",
      -c.postage,
      c.paid.filter((s) => s.postageOrderId).map(expense),
    ],
  ] as const;
  return (
    <>
      <div className="stat-grid cash-stats">
        <Stat
          title="Money in"
          value={c.received}
          prior={p.received}
          format={money}
          action={ledgerLink(c, "receipts")}
        />
        <Stat
          title="Expenses"
          value={c.spent}
          prior={p.spent}
          format={money}
          action={ledgerLink(c, "expenses")}
          reverse
        />
        <Stat
          title="Net cash flow"
          value={c.net}
          prior={p.net}
          format={money}
          action={ledgerLink(c)}
        />
      </div>
      <Trend report={report} />
      <div className="report-pair">
        <Panel className="report-breakdown">
          <h2>Cash breakdown</h2>
          <p className="report-caption">Payments and costs by payment date</p>
          {breakdown.map(([title, amount, rows]) => (
            <Drill
              key={title}
              detail={{ title, description: dateSpan(c), rows }}
            >
              <span className="flex-1">{title}</span>
              <strong className={amount < 0 ? "negative" : ""}>
                {money(amount || 0)}
              </strong>
            </Drill>
          ))}
          <div className="subtotal">
            <span>Net cash flow</span>
            <strong>{money(c.net)}</strong>
          </div>
          <Link to={ledgerLink(c)} className="report-link">
            View all transactions <ArrowRight size={16} />
          </Link>
        </Panel>
        <Ranking
          title="Spend by supplier"
          caption="Share of expenses, including postage"
          total={c.spent}
          footer={
            c.paid.length > 0 && (
              <dl className="supplier-summary">
                <div>
                  <dt>Suppliers</dt>
                  <dd>{suppliers.size}</dd>
                </div>
                <div>
                  <dt>Expenses</dt>
                  <dd>{c.paid.length}</dd>
                </div>
                <div>
                  <dt>Average cost</dt>
                  <dd>{money(Math.round(c.spent / c.paid.length))}</dd>
                </div>
              </dl>
            )
          }
          list={Array.from(suppliers.values(), (rows) => {
            const label = rows[0]!.supplier,
              metric = sum(rows, (s) => s.totalCents);
            return {
              label,
              metric,
              hint:
                rows.length +
                (rows.length === 1 ? " purchase" : " purchases") +
                " · " +
                Math.round((100 * metric) / c.spent) +
                "%",
              value: money(metric),
              detail: {
                title: label,
                description: "Expenses · " + dateSpan(c),
                rows: rows.map(expense),
              },
            };
          })}
        />
      </div>
    </>
  );
}
