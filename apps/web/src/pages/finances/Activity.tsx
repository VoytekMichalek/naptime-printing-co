import { usePageState } from "../../components/StudioScreen";
import { Button } from "../../components/ui/button";
import { Link } from "react-router-dom";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  Search,
} from "lucide-react";
import { money, sum, type Supply, type Receipt } from "@naptime/shared";
import { dateLabel, entryLabel, paymentNote } from "../../lib/dates";
import { Empty, Input, Panel } from "../../components/ui/primitives";
import { Picker } from "../../components/ui/Picker";

export type Mode = "Activity" | "Money in" | "Supply purchases" | "Expenses";
type Row = { date: string } & (
  | { receipt: Receipt; supply: null }
  | { receipt: null; supply: Supply }
);
const amount = (row: Row) =>
  row.receipt ? row.receipt.amountCents : -row.supply.totalCents;

function label({ receipt, supply }: Row) {
  if (receipt) return entryLabel(receipt);
  if (supply.status === "Cancelled") return "Cancelled";
  return supply.postageOrderId ? "Postage" : "Supplies";
}

function Entry({ row, edit }: { row: Row; edit: (s: Supply) => void }) {
  const { receipt: r, supply: s } = row;
  const value = amount(row);
  const Arrow = value >= 0 ? ArrowDownLeft : ArrowUpRight;
  const type = label(row);
  const details = (
    <>
      <span
        className={
          "hidden size-8 shrink-0 place-items-center rounded-xl sm:grid " +
          (value >= 0
            ? "bg-[#e5f6ee] text-[#27745b]"
            : "bg-[#ffebe0] text-[#a4512c]")
        }
      >
        <Arrow size={16} />
      </span>
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <strong className="text-[15px]">{r ? r.customer : s.supplier}</strong>
        <small className="mt-0.5 line-clamp-2 text-[13px] text-[#726480]">
          {r
            ? [r.reference, paymentNote(r.note)].filter(Boolean).join(" · ")
            : [s.reference, s.description].filter(Boolean).join(" · ")}
        </small>
      </span>
      <span className="grid max-w-[44%] gap-0.5 text-right tabular-nums [overflow-wrap:anywhere]">
        <strong className={value >= 0 ? "text-[#1d7759]" : ""}>
          {s && s.status !== "Paid" ? money(s.totalCents) : money(value)}
        </strong>
        <span className="text-xs font-semibold text-[#766a88]">{type}</span>
      </span>
      <ChevronRight size={16} className="shrink-0 text-[#968ba9]" />
    </>
  );
  const style =
    "flex w-full items-center gap-2 rounded-xl py-3 text-left hover:bg-[#faf7ff] sm:gap-4 sm:px-3";
  return (
    <li>
      {r || s.postageOrderId ? (
        <Link
          className={style}
          to={
            r
              ? "/orders/" + r.orderId + "?tab=payments"
              : "/orders/" + s.postageOrderId
          }
        >
          {details}
        </Link>
      ) : (
        <button className={style} onClick={() => edit(s)}>
          {details}
        </button>
      )}
    </li>
  );
}
export function Activity({
  query,
  setQuery,
  rows,
  mode,
  select,
  edit,
}: {
  query: string;
  setQuery: (value: string) => void;
  rows: Row[];
  mode: Mode;
  select: (v: Mode) => void;
  edit: (s: Supply) => void;
}) {
  const [daysShown, setDaysShown] = usePageState("ledger-days", 14);
  const term = query.trim().toLowerCase();
  const matches = term
    ? rows.filter((row) => {
        const { receipt: r, supply: s } = row;
        const fields = r
          ? [r.customer, r.reference, paymentNote(r.note), r.kind]
          : [s.supplier, s.reference, s.description, s.status];
        return [...fields, label(row), dateLabel(row.date)].some((v) =>
          v.toLowerCase().includes(term),
        );
      })
    : rows;
  const cash = mode !== "Supply purchases";
  const grouped = new Map<string, Row[]>();
  for (const row of matches) {
    if (!grouped.has(row.date)) grouped.set(row.date, []);
    grouped.get(row.date)!.push(row);
  }
  // Keep each daily subtotal together even when one day has many entries.
  const days = [...grouped];
  const shown = term ? days : days.slice(0, daysShown);
  return (
    <Panel>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2>{mode === "Activity" ? "Cash activity" : mode}</h2>
        <div className="relative min-w-0 flex-auto sm:ml-auto sm:max-w-80">
          <Search
            className="absolute left-3 top-3.5 text-[#827793]"
            size={17}
          />
          <Input
            type="search"
            className="pl-10!"
            aria-label="Search transactions"
            placeholder="Name, date or reference…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <Picker
          aria-label="Transaction view"
          className="sm:max-w-48"
          value={mode}
          onPick={(v) => select(v as Mode)}
          choices={["Activity", "Money in", "Supply purchases", "Expenses"]}
        />
      </div>
      {mode === "Supply purchases" && (
        <p className="mb-3 text-sm text-[#716a80]">
          Open a purchase to edit it. Cancelled purchases are excluded from
          expenses.
        </p>
      )}
      {term && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>
            {matches.length} {matches.length === 1 ? "match" : "matches"}
            {cash ? " · Net " + money(sum(matches, amount)) : ""}
          </span>
          <button
            className="font-semibold text-[#6743a5]"
            onClick={() => setQuery("")}
          >
            Clear search
          </button>
        </div>
      )}
      {!matches.length && (
        <Empty>
          {!term && mode === "Activity"
            ? "Payments and expenses will appear here."
            : "No matching entries."}
        </Empty>
      )}
      <div key={mode} className="finance-entries">
        {shown.map(([date, entries]) => (
          <section key={date}>
            <h3 className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#f6f3fc] px-3 py-2 text-[13px] font-semibold text-[#65557f] tabular-nums">
              <time dateTime={date}>{dateLabel(date)}</time>
              {cash && <span>Net {money(sum(entries, amount))}</span>}
            </h3>
            <ul className="divide-y divide-[#eeebf4]">
              {entries.map((row) => (
                <Entry
                  key={row.receipt?.id ?? row.supply?.id}
                  row={row}
                  edit={edit}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>
      {shown.length < days.length && (
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 pt-3 text-sm text-[#716580]">
          <span>
            Showing {shown.length} of {days.length} dates
          </span>
          <Button
            variant="outline"
            onClick={() => setDaysShown(daysShown + 14)}
          >
            Show older entries
          </Button>
        </div>
      )}
    </Panel>
  );
}
