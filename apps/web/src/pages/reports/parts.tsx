import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowDownRight, ArrowUpRight, ChevronRight } from "lucide-react";
import {
  money,
  statusLabel,
  handover,
  type Period,
  type ReportOrder,
  type ReportSupply,
} from "@naptime/shared";
import { Modal, Panel } from "../../components/ui/primitives";
import { dateLabel } from "../../lib/dates";

export const dateSpan = (p: Period) =>
  dateLabel(p.from) + (p.from === p.to ? "" : " – " + dateLabel(p.to));
export const ledgerLink = (p: Period, mode?: "receipts" | "expenses") =>
  "/transactions?from=" +
  p.from +
  "&to=" +
  p.to +
  (mode ? "&view=" + mode : "");

export function Stat({
  title,
  value,
  prior,
  format = String,
  reverse = false,
  unit = "",
  action,
}: {
  title: string;
  value: number | null;
  prior: number | null;
  format?: (n: number) => string;
  reverse?: boolean;
  unit?: string;
  action: string | Detail;
}) {
  const change =
    value === null || prior === null
      ? null
      : Math.round((value - prior) * 10) / 10;
  const Arrow = change && change > 0 ? ArrowUpRight : ArrowDownRight;
  const contents = (
    <span className="metric">
      <span className="metric-label">{title}</span>
      <strong className={value !== null && value < 0 ? "negative" : ""}>
        {value === null ? "—" : format(value)}
      </strong>
      <span className="metric-comparison">
        {change === null ? (
          value === null ? (
            "No data"
          ) : (
            "No prior data"
          )
        ) : change === 0 ? (
          "No change"
        ) : (
          <span className={change > 0 !== reverse ? "positive" : "negative"}>
            <Arrow size={15} className="shrink-0" />
            {change > 0 ? "+" : "−"}
            {unit
              ? Math.abs(change) + (Math.abs(change) === 1 ? " pt" : unit)
              : format(Math.abs(change))}
          </span>
        )}
      </span>
    </span>
  );
  return typeof action === "string" ? (
    <Link className="report-drill stat" to={action}>
      {contents}
      <ChevronRight size={16} />
    </Link>
  ) : (
    <Drill className="stat" detail={action}>
      {contents}
    </Drill>
  );
}

export type Detail = {
  title: string;
  description: string;
  rows: { title: string; note: string; value: string; to: string }[];
};
export function Drill({
  detail,
  children,
  className = "",
}: {
  detail: Detail;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        className={"report-drill " + className}
        disabled={!detail.rows.length}
        onClick={() => setOpen(true)}
      >
        {children}
        <ChevronRight
          className={
            "shrink-0 text-[#9887b4]" + (detail.rows.length ? "" : " invisible")
          }
          size={16}
        />
      </button>
      {open && (
        <Modal
          open
          title={detail.title}
          description={detail.description}
          onOpenChange={setOpen}
        >
          <div className="divide-y divide-[#eee9f4]">
            {detail.rows.map((row, i) => (
              <Link key={i} to={row.to} className="report-drill">
                <span className="grid flex-1 gap-1">
                  <strong>{row.title}</strong>
                  <small>{row.note}</small>
                </span>
                <strong>{row.value}</strong>
                <ChevronRight size={16} />
              </Link>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}

export const orderRow = (o: ReportOrder) => ({
  title: o.customer,
  note:
    o.reference +
    " · " +
    statusLabel(o) +
    (o.stage === handover
      ? o.fulfilmentDate
        ? " · " + dateLabel(o.fulfilmentDate)
        : ""
      : o.dueDate
        ? " · Due " + dateLabel(o.dueDate)
        : ""),
  value: money(o.totalCents),
  to: "/orders/" + o.id,
});
export const supplyRow = (s: ReportSupply) => ({
  title: s.supplier,
  note: (s.paidOn ? "Paid " : "Ordered ") + dateLabel(s.paidOn ?? s.orderedOn),
  value: money(s.totalCents),
  to: s.postageOrderId
    ? "/orders/" + s.postageOrderId
    : "/transactions?supply=" + s.id,
});

export function Ranking({
  title,
  caption,
  list,
  footer,
  total,
  controls,
}: {
  title: string;
  caption: string;
  footer?: ReactNode;
  controls?: ReactNode;
  total?: number;
  list: {
    label: string;
    metric: number;
    value: string;
    hint?: string;
    detail: Detail;
  }[];
}) {
  const [expanded, setExpanded] = useState(false);
  const rows = [...list].sort(
    (a, b) => b.metric - a.metric || a.label.localeCompare(b.label),
  );
  const max = total ?? rows[0]?.metric ?? 0;
  return (
    <Panel className="rankings">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>{title}</h2>
        {controls}
      </div>
      <p className="report-caption">{caption}</p>
      {!rows.length && (
        <p className="queue-empty">No matching records in this period.</p>
      )}
      {rows
        .slice(0, expanded ? undefined : 5)
        .map(({ label, value, hint, detail, metric }, i) => (
          <Drill key={label + i} detail={detail}>
            <span className="grid min-w-0 flex-1 gap-2">
              <span className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1">
                <span>
                  {label}{" "}
                  {hint && (
                    <small className="block sm:inline sm:ml-1">{hint}</small>
                  )}
                </span>
                <strong>{value}</strong>
              </span>
              <span className="h-1.5 rounded-full bg-[#f2edf9]">
                <span
                  className="block h-full rounded-full bg-[#9574d0]"
                  style={{ width: (max ? (100 * metric) / max : 0) + "%" }}
                />
              </span>
            </span>
          </Drill>
        ))}
      {rows.length > 5 && (
        <button
          aria-expanded={expanded}
          className="report-link"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Show less" : "Show all " + rows.length}
        </button>
      )}
      {footer}
    </Panel>
  );
}
