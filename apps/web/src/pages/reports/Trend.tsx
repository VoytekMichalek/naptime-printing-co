import { useRef } from "react";
import { usePageState } from "../../components/StudioScreen";
import { IntervalTable } from "./IntervalTable";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { money, type Report } from "@naptime/shared";
import { Panel } from "../../components/ui/primitives";
import { dateLabel } from "../../lib/dates";
import { Drill, dateSpan, ledgerLink, orderRow } from "./parts";

type Point = Report["series"][number];
const teal = "#20977f",
  gold = "#ed9766",
  purple = "#7954bc";
const compact = new Intl.NumberFormat("en-AU", {
  notation: "compact",
  maximumFractionDigits: 1,
});
function axis(values: number[], cash: boolean) {
  const low = Math.min(0, ...values),
    high = Math.max(0, ...values);
  const raw = Math.max(1, (high - low) / 4);
  const base = 10 ** Math.floor(Math.log10(raw));
  const step =
    (raw / base <= 1 ? 1 : raw / base <= 2 ? 2 : raw / base <= 5 ? 5 : 10) *
    base;
  const min = Math.floor(low / step) * step,
    max = Math.ceil(high / step) * step || (min ? 0 : step);
  const ticks = Array.from(
    { length: Math.round((max - min) / step) + 1 },
    (_, i) => min + step * i,
  );
  function label(n: number) {
    if (!cash) return compact.format(n);
    if (Math.abs(n) < 100) return n === 0 ? "$0" : money(n);
    return (n < 0 ? "−" : "") + "$" + compact.format(Math.abs(n) / 100);
  }
  return { ticks, label, y: (n: number) => (100 * (max - n)) / (max - min) };
}
function tick(s: Point, unit: string) {
  const date = new Date(s.from);
  if (unit === "Year") return s.from.slice(0, 4);
  if (unit === "Quarter")
    return (
      "Q" + (1 + Math.floor(date.getUTCMonth() / 3)) + " ’" + s.from.slice(2, 4)
    );
  if (unit === "Month")
    return date.toLocaleDateString("en-AU", {
      month: "short",
      timeZone: "UTC",
    });
  return dateLabel(s.from).slice(0, 5);
}
function Bar({
  v,
  y,
  color,
  side,
}: {
  v: number;
  y: (n: number) => number;
  color: string;
  side: "left" | "right";
}) {
  if (!v) return null;
  return (
    <span
      className="absolute w-[28%] max-w-9"
      style={{
        [side]: "51%",
        top: Math.min(y(v), y(0)) + "%",
        height: Math.abs(y(0) - y(v)) + "%",
        minHeight: "1px",
        background: color,
        borderRadius: v > 0 ? "5px 5px 0 0" : "0 0 5px 5px",
      }}
    />
  );
}

export function Trend({
  report,
  ops = false,
}: {
  report: Report;
  ops?: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const { series, unit } = report;
  const n = series.length;
  const stateKey =
    (ops ? "ops" : "cash") + report.current.from + report.current.to;
  const [mode, setMode] = usePageState(stateKey + "-mode", "period");
  const running = mode === "running";
  const [index, setIndex] = usePageState(stateKey + "-index", n - 1);
  const selected = series[index]!;
  const values = (s: Point) =>
    ops
      ? [s.placed.length, s.completed.length]
      : running
        ? [s.running]
        : [s.received, s.spent, s.net];
  const names = ops
    ? ["New orders", "Completed"]
    : running
      ? ["Running net"]
      : ["Money in", "Expenses", "Net"];
  const colors = ops
    ? [purple, teal]
    : running
      ? [purple]
      : [teal, gold, purple];
  const format = (v: number) => (ops ? String(v) : money(v));
  const { y, ticks, label } = axis(series.flatMap(values), !ops);
  const x = (i: number) => ((i + 0.5) * 100) / n;
  const line = (s: Point) => (running ? s.running : s.net);
  const coords = series.map((s, i) => x(i) + "," + y(line(s))).join(" ");
  const hasActivity = series.some((s) =>
    ops ? s.placed.length + s.completed.length : s.entries.length || s.spent,
  );
  const short = (s: Point) => tick(s, unit);
  return (
    <Panel className="trend">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 tabIndex={-1} ref={heading}>
          {ops ? "Order activity" : "Cash flow trend"}
        </h2>
        <div className="trend-mode" role="group" aria-label="Report display">
          <button
            aria-pressed={mode === "period"}
            onClick={() => setMode("period")}
          >
            {ops ? "Chart" : "By period"}
          </button>
          {!ops && (
            <button aria-pressed={running} onClick={() => setMode("running")}>
              Running net
            </button>
          )}
          <button
            aria-pressed={mode === "table"}
            onClick={() => setMode("table")}
          >
            Table
          </button>
        </div>
      </div>
      {mode === "table" ? (
        <IntervalTable
          ops={ops}
          report={report}
          select={(i) => {
            setIndex(i);
            setMode("period");
            heading.current?.focus({ preventScroll: true });
            heading.current?.scrollIntoView({ block: "start" });
          }}
        />
      ) : (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-[#675d77]">
            {names.map((name, j) => (
              <span key={name} className="inline-flex items-center gap-1.5">
                <span
                  className="size-2.5 rounded-sm"
                  style={{ background: colors[j] }}
                />
                {name}
              </span>
            ))}
            <span className="ml-auto">By {unit.toLowerCase()}</span>
          </div>
          {hasActivity ? (
            <>
              <div
                className="plot"
                role="group"
                aria-label={
                  ops ? "Order activity by period" : "Cash flow by period"
                }
              >
                {ticks.map((t) => (
                  <div
                    key={t}
                    className="plot-grid"
                    style={{
                      top: y(t) + "%",
                      borderColor: t === 0 ? "#c4b8dc" : "#eeeaf5",
                    }}
                  >
                    <span>{label(t)}</span>
                  </div>
                ))}
                {series.map((s, i) => {
                  const valuesAt = values(s);
                  const caption =
                    dateSpan(s) +
                    ", " +
                    names
                      .map((name, j) => name + " " + format(valuesAt[j]!))
                      .join(", ");
                  const selected = i === index;
                  const visible = i % Math.ceil(n / 7) === 0;
                  return (
                    <button
                      type="button"
                      key={s.from}
                      aria-label={caption}
                      aria-pressed={selected}
                      style={{
                        left: (i * 100) / n + "%",
                        width: 100 / n + "%",
                      }}
                      onFocus={() => setIndex(i)}
                      onClick={() => setIndex(i)}
                    >
                      {!running && (
                        <>
                          <Bar
                            v={valuesAt[0]!}
                            color={colors[0]!}
                            y={y}
                            side="right"
                          />
                          <Bar
                            v={valuesAt[1]!}
                            color={colors[1]!}
                            y={y}
                            side="left"
                          />
                        </>
                      )}
                      {!ops && (
                        <span
                          className="plot-dot"
                          style={{ top: y(line(s)) + "%" }}
                        />
                      )}
                      {visible && (
                        <span
                          className={
                            "plot-label " +
                            ((unit === "Month" && n <= 6) ||
                            i % (2 * Math.ceil(n / 7)) === 0
                              ? ""
                              : "wide-label")
                          }
                        >
                          {short(s)}
                        </span>
                      )}
                    </button>
                  );
                })}
                {!ops && n > 1 && (
                  <svg
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                  >
                    {running && (
                      <polygon
                        fill="#805cc219"
                        points={
                          x(0) +
                          "," +
                          y(0) +
                          " " +
                          coords +
                          " " +
                          x(n - 1) +
                          "," +
                          y(0)
                        }
                      />
                    )}
                    <polyline
                      vectorEffect="non-scaling-stroke"
                      fill="none"
                      stroke={purple}
                      strokeWidth="2.75"
                      strokeLinejoin="round"
                      points={coords}
                    />
                  </svg>
                )}
              </div>
              <div className="plot-summary">
                <div className="plot-interval">
                  <button
                    className="plot-step"
                    disabled={!index}
                    aria-label="Previous interval"
                    onClick={() => setIndex(index - 1)}
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <span className="text-center">
                    {dateSpan(
                      running
                        ? { from: report.current.from, to: selected.to }
                        : selected,
                    )}
                  </span>
                  <button
                    className="plot-step"
                    disabled={index === n - 1}
                    aria-label="Next interval"
                    onClick={() => setIndex(index + 1)}
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
                <div className="plot-values" aria-live="polite">
                  {names.map((name, j) => (
                    <div key={name}>
                      <small className="block">{name}</small>
                      <strong>{format(values(selected)[j]!)}</strong>
                    </div>
                  ))}
                </div>
                {ops ? (
                  <Drill
                    detail={{
                      title: "Orders in this interval",
                      description: dateSpan(selected),
                      rows: [
                        ...selected.placed.map((o) => ({
                          ...orderRow(o),
                          note:
                            o.reference + " · Opened " + dateLabel(o.opened),
                        })),
                        ...selected.completed.map((o) => ({
                          ...orderRow(o),
                          note:
                            o.reference +
                            " · Completed " +
                            dateLabel(o.fulfilmentDate!),
                        })),
                      ],
                    }}
                  >
                    {selected.placed.length + selected.completed.length
                      ? "View order activity"
                      : "No orders in this interval"}
                  </Drill>
                ) : (
                  <Link
                    className="report-link"
                    to={ledgerLink({
                      from: running ? report.current.from : selected.from,
                      to: selected.to,
                    })}
                  >
                    View transactions <ArrowRight size={15} />
                  </Link>
                )}
              </div>
            </>
          ) : (
            <div className="grid min-h-52 place-content-center text-center">
              <strong>
                {ops ? "No orders opened or completed" : "No cash activity"} in
                this period
              </strong>
              <p className="report-caption">
                {ops
                  ? "Try a different date range."
                  : "Record payments or expenses to see trends."}
              </p>
            </div>
          )}
          {running && (
            <p className="report-caption">
              Starts at $0 for this date range and adds each interval’s net cash
              flow.
            </p>
          )}
        </>
      )}
    </Panel>
  );
}
