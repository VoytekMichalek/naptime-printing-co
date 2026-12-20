import {
  ArrowDownLeft,
  ArrowRight,
  ChartNoAxesCombined,
  ShoppingBag,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  money,
  sum,
  type Report,
  type ReportData,
  type ReportSupply,
} from "@naptime/shared";
import { Panel } from "../../components/ui/primitives";
import { outstanding } from "../orders/orderList";
import {
  Drill,
  Ranking,
  Stat,
  orderRow,
  supplyRow,
  ledgerLink,
  dateSpan,
} from "./parts";
import { Trend } from "./Trend";

export function Cash({ report, data }: { report: Report; data: ReportData }) {
  const { current: c, prior: p } = report;
  const balances = data.orders
    .filter(outstanding)
    .sort((a, b) => b.balanceCents - a.balanceCents);
  const unpaid = data.supplies.filter((s) => s.status === "Ordered");
  const owed = sum(balances, (o) => o.balanceCents);
  const pending = sum(unpaid, (s) => s.totalCents);
  const suppliers = new Map<string, ReportSupply[]>();
  const references = new Map(data.orders.map((o) => [o.id, o.reference]));
  for (const s of c.paid) {
    const key = s.supplier.toLocaleLowerCase("en-AU");
    if (!suppliers.has(key)) suppliers.set(key, []);
    suppliers.get(key)!.push(s);
  }
  const cashRows = [
    ["Customer payments", c.payments],
    ["Refunds", c.refunds],
    ["Corrections", c.corrections],
    ["Money in", c.received],
    ["Expenses", -c.spent],
    ["Net cash flow", c.net],
  ] as const;
  return (
    <>
      <div className="stat-grid sm:grid-cols-3">
        <Stat
          title="Net cash flow"
          value={c.net}
          prior={p.net}
          icon={ChartNoAxesCombined}
          format={money}
          tone="bg-[#ece4ff] text-[#7251b2]"
        />
        <Stat
          title="Money in"
          value={c.received}
          prior={p.received}
          icon={ArrowDownLeft}
          format={money}
          tone="bg-[#e2f6ed] text-[#218063]"
        />
        <Stat
          title="Expenses"
          value={c.spent}
          prior={p.spent}
          icon={ShoppingBag}
          format={money}
          tone="bg-[#ffebdf] text-[#b4582c]"
          reverse
        />
      </div>
      <div className="report-main">
        <Trend report={report} />
        <Panel className="report-breakdown">
          <h2>Cash breakdown</h2>
          <p className="report-caption">Based on payment dates</p>
          <dl className="report-lines">
            {cashRows.map(([label, n]) => (
              <div
                key={label}
                className={
                  label === "Money in" || label === "Net cash flow"
                    ? "subtotal"
                    : ""
                }
              >
                <dt>{label}</dt>
                <dd className={n < 0 ? "negative" : ""}>{money(n || 0)}</dd>
              </div>
            ))}
          </dl>
          <p className="report-caption">
            Expenses include paid supplies and the postage recorded on orders.
          </p>
          <Link to={ledgerLink(c)} className="report-link">
            Open period in Finances <ArrowRight size={16} />
          </Link>
        </Panel>
      </div>
      <div className="report-pair">
        <Ranking
          title="Spend by supplier"
          caption="Paid purchases in the selected period"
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
                rows: rows.map((s) => {
                  const row = supplyRow(s);
                  const reference =
                    s.postageOrderId && references.get(s.postageOrderId);
                  return reference
                    ? { ...row, title: row.title + " · " + reference }
                    : row;
                }),
              },
            };
          })}
        />
        <Panel>
          <h2>Outstanding today</h2>
          <p className="report-caption">Across all orders and purchases</p>
          <Drill
            detail={{
              title: "Customer balances",
              description:
                "Confirmed orders with money owing, including completed work.",
              rows: balances.map((o) => ({
                ...orderRow(o),
                value: money(o.balanceCents),
              })),
            }}
          >
            <span className="flex-1">
              Customers owe you <small>({balances.length})</small>
            </span>
            <strong>{money(owed)}</strong>
          </Drill>
          <Drill
            detail={{
              title: "Unpaid supplies",
              description: "Purchases waiting for payment.",
              rows: unpaid.map(supplyRow),
            }}
          >
            <span className="flex-1">
              You owe suppliers <small>({unpaid.length})</small>
            </span>
            <strong>{money(pending)}</strong>
          </Drill>
          <div className="subtotal flex flex-wrap justify-between gap-2">
            <span>Net if settled</span>
            <strong>{money(owed - pending)}</strong>
          </div>
          <p className="report-caption">
            If all customer and supplier balances were settled.
          </p>
        </Panel>
      </div>
    </>
  );
}
