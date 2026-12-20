import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";
import {
  money,
  statusLabel,
  type Period,
  type ReportOrder,
  type ReportSupply,
} from "@naptime/shared";
import { Modal, Panel } from "../../components/ui/primitives";
import { dateLabel } from "../../lib/dates";

export const dateSpan = (p: Period) =>
  dateLabel(p.from) + (p.from === p.to ? "" : " – " + dateLabel(p.to));
export const ledgerLink = (p: Period) =>
  "/finances?from=" + p.from + "&to=" + p.to;
export const none = (
  <p className="my-5 text-sm text-[#70647f]">
    No matching records in this period.
  </p>
);
export function Stat({
  title,
  value,
  prior,
  format = String,
  icon: Icon,
  tone,
  reverse = false,
  unit = "",
}: {
  title: string;
  value: number | null;
  prior: number | null;
  format?: (n: number) => string;
  icon: LucideIcon;
  tone: string;
  reverse?: boolean;
  unit?: string;
}) {
  const change =
    value === null || prior === null
      ? null
      : Math.round((value - prior) * 10) / 10;
  const Arrow = change && change > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <div className="stat">
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-[#675d79]">
        <span className={"grid size-8 place-items-center rounded-xl " + tone}>
          <Icon size={17} />
        </span>
        {title}
      </span>
      <strong className={value !== null && value < 0 ? "text-[#ac3650]" : ""}>
        {value === null ? "—" : format(value)}
      </strong>
      <span className="flex items-center gap-1 text-[13px] font-medium text-[#776b85]">
        {change === null ? (
          value === null ? (
            "No data"
          ) : (
            "No prior data"
          )
        ) : change === 0 ? (
          "No change"
        ) : (
          <span
            className={
              "inline-flex items-center gap-0.5 " +
              (change > 0 !== reverse ? "text-[#197457]" : "text-[#aa425c]")
            }
          >
            <Arrow size={16} className="shrink-0" />
            {change > 0 ? "+" : "−"}
            {unit ? Math.abs(change) + unit : format(Math.abs(change))}
          </span>
        )}
      </span>
    </div>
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
    (o.dueDate ? " · Due " + dateLabel(o.dueDate) : ""),
  value: money(o.totalCents),
  to: "/orders/" + o.id,
});
export const supplyRow = (s: ReportSupply) => ({
  title: s.supplier,
  note: (s.paidOn ? "Paid " : "Ordered ") + dateLabel(s.paidOn ?? s.orderedOn),
  value: money(s.totalCents),
  to: s.postageOrderId
    ? "/orders/" + s.postageOrderId
    : "/finances?supply=" + s.id,
});

export function Ranking({
  title,
  caption,
  list,
  footer,
  total,
}: {
  title: string;
  caption: string;
  footer?: ReactNode;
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
  const rows = [...list].sort((a, b) => b.metric - a.metric);
  const max = total ?? rows[0]?.metric ?? 0;
  return (
    <Panel className="rankings">
      <h2>{title}</h2>
      <p className="report-caption">{caption}</p>
      {!rows.length && none}
      {rows
        .slice(0, expanded ? undefined : 5)
        .map(({ label, value, hint, detail, metric }, i) => (
          <Drill key={i} detail={detail}>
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
              <span className="h-2 rounded-full bg-[#f2edf9]">
                <span
                  className="block h-full rounded-full bg-[#9878d3]"
                  style={{ width: (max ? (100 * metric) / max : 0) + "%" }}
                />
              </span>
            </span>
          </Drill>
        ))}
      {rows.length > 5 && (
        <button className="report-link" onClick={() => setExpanded(!expanded)}>
          {expanded ? "Show less" : "Show all " + rows.length}
        </button>
      )}
      {footer}
    </Panel>
  );
}
