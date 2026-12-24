import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { Banknote, Factory, Download, ArrowUpRight } from "lucide-react";
import {
  buildReport,
  dateSchema,
  reportPeriod,
  ranges,
  type Range,
  type ReportData,
} from "@naptime/shared";
import { api, today } from "../../lib/api";
import { ErrorState, Field, Loading } from "../../components/ui/primitives";
import { Button } from "../../components/ui/button";
import { Picker } from "../../components/ui/Picker";
import { Calendar } from "../../components/ui/Calendar";
import { Cash } from "./Cash";
import { Operations } from "./Operations";
import { Balances, Production } from "./Today";
import { dateSpan } from "./parts";
import { download } from "./download";
import { Comparison } from "./Comparison";
import "./reports.css";

export function Reports() {
  const [params, setParams] = useSearchParams();
  const ops = params.get("view") === "operations";
  const yearly = params.get("compare") === "year";
  const day = today();
  const range: Range =
    ranges.find((r) => r === params.get("range")) ?? "Last 6 months";
  const custom = {
    from:
      dateSchema.safeParse(params.get("from")).data ?? day.slice(0, 7) + "-01",
    to: dateSchema.safeParse(params.get("to")).data ?? day,
  };
  const { from, to } = reportPeriod(range, day, custom);
  const invalid =
    from > to
      ? "Choose an end date on or after the start date."
      : to > day
        ? "Choose today or an earlier date for this report."
        : from < "1900-01-01"
          ? "Choose a start date from 1900 onwards."
          : null;
  function set(key: string, value: string) {
    const next = new URLSearchParams(params);
    next.set(key, value);
    setParams(next, { replace: true });
  }
  const q = useQuery({
    queryKey: ["reports"],
    queryFn: () => api<ReportData>("/admin/reports"),
    refetchOnWindowFocus: true,
  });
  const report = useMemo(
    () =>
      q.data && !invalid ? buildReport(q.data, { from, to }, yearly) : null,
    [q.data, from, to, invalid, yearly],
  );
  return (
    <div className="reports">
      <header className="report-head">
        <h1>Reports</h1>
        <div className="report-tabs" role="group" aria-label="Report type">
          <button aria-pressed={!ops} onClick={() => set("view", "cash")}>
            <Banknote size={17} />
            Cash flow
          </button>
          <button aria-pressed={ops} onClick={() => set("view", "operations")}>
            <Factory size={17} />
            Operations
          </button>
        </div>
        <Link className="report-link" to={ops ? "/orders" : "/transactions"}>
          {ops ? "Open Orders" : "Transactions"} <ArrowUpRight size={16} />
        </Link>
      </header>
      {q.isPending ? (
        <Loading />
      ) : q.error ? (
        <ErrorState error={q.error} retry={() => void q.refetch()} />
      ) : ops ? (
        <Production data={q.data} day={day} />
      ) : (
        <Balances data={q.data} day={day} />
      )}
      <div className="period-controls">
        <div>
          <h2 className="display">{ops ? "Order performance" : "Cash flow"}</h2>
          {range !== "Custom dates" && <span>{dateSpan({ from, to })}</span>}
        </div>
        <Picker
          aria-label="Report period"
          value={range}
          choices={ranges}
          onPick={(v) => set("range", v)}
          className="period-picker"
        />
        <Button
          variant="outline"
          disabled={!report || !!q.error}
          onClick={() => report && download(report, ops)}
        >
          <Download size={16} /> Export CSV
        </Button>
      </div>
      <div className="report-dates">
        {range === "Custom dates" ? (
          <div className="grid w-full grid-cols-2 gap-3 max-[374px]:grid-cols-1 sm:max-w-sm">
            <Field label="From">
              <Calendar
                value={custom.from}
                required
                onPick={(v) => set("from", v)}
              />
            </Field>
            <Field label="To">
              <Calendar
                value={custom.to}
                required
                onPick={(v) => set("to", v)}
              />
            </Field>
          </div>
        ) : null}
        {report && (
          <Comparison
            ops={ops}
            report={report}
            yearly={yearly}
            compare={(v) => set("compare", v)}
          />
        )}
      </div>
      {invalid ? (
        <div className="mt-4">
          <ErrorState error={new Error(invalid)} />
        </div>
      ) : (
        q.isSuccess &&
        report &&
        (ops ? (
          <Operations key={from + to} report={report} />
        ) : (
          <Cash key={from + to} report={report} data={q.data} />
        ))
      )}
    </div>
  );
}
