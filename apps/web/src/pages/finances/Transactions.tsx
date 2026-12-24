import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowDownLeft,
  ArrowRight,
  ChartNoAxesCombined,
  Plus,
  ShoppingBag,
  type LucideIcon,
} from "lucide-react";
import {
  cashSummary,
  dateSchema,
  money,
  type Finances as Ledger,
  type Supply,
  type Period,
} from "@naptime/shared";
import { api, today } from "../../lib/api";
import { Activity, type Mode } from "./Activity";
import { usePageState } from "../../components/StudioScreen";
import { Button } from "../../components/ui/button";
import { Calendar } from "../../components/ui/Calendar";
import { Picker } from "../../components/ui/Picker";
import {
  Heading,
  Loading,
  ErrorState,
  Field,
} from "../../components/ui/primitives";
import { PaymentDialog, SupplyForm } from "./Entries";

function dates(range: string, custom: Period) {
  const now = today();
  const first = now.slice(0, 7) + "-01";
  if (range === "This month") return { from: first, to: now };
  if (range === "Last month") {
    const end = new Date(Date.parse(first) - 86400000)
      .toISOString()
      .slice(0, 10);
    return { from: end.slice(0, 7) + "-01", to: end };
  }
  if (range === "This year")
    return { from: now.slice(0, 4) + "-01-01", to: now };
  if (range === "Custom dates") return custom;
  return { from: "", to: "" };
}
function Balance({
  title,
  value,
  Icon,
  tone,
  select,
  active,
}: {
  title: string;
  value: number;
  Icon: LucideIcon;
  tone: string;
  select: () => void;
  active: boolean;
}) {
  return (
    <button
      className={
        "finance-total min-w-0 rounded-2xl border bg-white p-3 text-left transition hover:border-[#bcacdd] sm:p-5 " +
        (active ? "border-[#b6a0dd] ring-1 ring-[#e1d6f7]" : "border-[#e7e2f0]")
      }
      aria-pressed={active}
      onClick={select}
    >
      <span
        className={"mb-3 grid size-9 place-items-center rounded-xl " + tone}
      >
        <Icon size={20} />
      </span>
      <span className="block text-sm font-medium text-[#6b617c]">{title}</span>
      <strong
        className={
          "mt-1 block text-lg tabular-nums [overflow-wrap:anywhere] sm:text-2xl " +
          (value < 0 ? "text-[#ae3859]" : "")
        }
      >
        {money(value)}
      </strong>
    </button>
  );
}

export function Transactions() {
  const [params, setParams] = useSearchParams();
  const from = dateSchema.safeParse(params.get("from")).data;
  const to = dateSchema.safeParse(params.get("to")).data;
  const [range, setRange] = usePageState<string>(
    "finance-range",
    from && to ? "Custom dates" : "All time",
  );
  const [custom, setCustom] = usePageState("finance-custom", {
    from: from ?? today().slice(0, 7) + "-01",
    to: to ?? today(),
  });
  const [mode, setMode] = usePageState<Mode>(
    "finance-mode",
    params.get("view") === "receipts"
      ? "Money in"
      : params.get("view") === "expenses"
        ? "Expenses"
        : "Activity",
  );
  const [query, setQuery] = usePageState("ledger-search", "");
  const [editing, setEditing] = useState<Supply | "new" | null>(null);
  const [receiving, setReceiving] = useState(false);
  const q = useQuery({
    queryKey: ["finances"],
    queryFn: () => api<Ledger>("/admin/finances"),
  });
  if (q.isPending) return <Loading />;
  if (q.error)
    return <ErrorState error={q.error} retry={() => void q.refetch()} />;
  const supply =
    editing ??
    q.data.supplies.find(
      (s) => !s.postageOrderId && s.id === params.get("supply"),
    );
  const period = dates(range, custom);
  const invalid = period.from > period.to;
  function showSaved(view: Mode, savedDates: string[]) {
    if (!savedDates.length) return;
    if (
      period.from &&
      !savedDates.some((day) => day >= period.from && day <= period.to)
    )
      setRange("All time");
    setQuery("");
    setMode(view);
  }
  const { profit, received, spent, payments, paid, purchases } = cashSummary(
    q.data,
    period,
  );
  const supplies =
    mode === "Supply purchases" ? purchases : mode === "Money in" ? [] : paid;
  const rows = [
    ...(mode === "Money in" || mode === "Activity"
      ? payments.map((r) => ({ date: r.date, receipt: r, supply: null }))
      : []),
    ...supplies.map((s) => ({
      date: s.paidOn ?? s.orderedOn,
      receipt: null,
      supply: s,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <Heading
        title="Transactions"
        filter={
          <Picker
            aria-label="Transaction period"
            className="sm:max-w-56"
            value={range}
            choices={[
              "All time",
              "This month",
              "Last month",
              "This year",
              "Custom dates",
            ]}
            onPick={setRange}
          />
        }
      >
        <div className="finance-actions flex flex-wrap items-center gap-2">
          <Button
            className="max-sm:px-2.5"
            variant="outline"
            onClick={() => setReceiving(true)}
          >
            <ArrowDownLeft size={17} />
            Record payment
          </Button>
          <Button className="max-sm:px-2.5" onClick={() => setEditing("new")}>
            <Plus size={17} />
            Add purchase
          </Button>
        </div>
      </Heading>
      {range === "Custom dates" && (
        <div className="mb-5 grid w-full grid-cols-2 gap-2 max-[374px]:grid-cols-1 sm:max-w-md">
          <Field label="From">
            <Calendar
              required
              value={custom.from}
              onPick={(from) => setCustom({ ...custom, from })}
            />
          </Field>
          <Field label="To">
            <Calendar
              required
              value={custom.to}
              onPick={(to) => setCustom({ ...custom, to })}
            />
          </Field>
        </div>
      )}
      {invalid ? (
        <ErrorState
          error={new Error("Choose an end date on or after the start date.")}
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 [&>.finance-total:last-child]:max-sm:col-span-2">
            <Balance
              title="Money in"
              Icon={ArrowDownLeft}
              value={received}
              tone="bg-[#dff4ec] text-[#268061]"
              select={() => setMode("Money in")}
              active={mode === "Money in"}
            />
            <Balance
              title="Expenses"
              Icon={ShoppingBag}
              value={spent}
              tone="bg-[#ffe9de] text-[#a54c26]"
              select={() => setMode("Expenses")}
              active={mode === "Expenses"}
            />
            <Balance
              title="Net cash flow"
              Icon={ChartNoAxesCombined}
              value={profit}
              tone="bg-[#e5f0fb] text-[#366795]"
              select={() => setMode("Activity")}
              active={mode === "Activity"}
            />
          </div>
          <div className="my-3 flex flex-wrap items-center justify-between gap-x-4 text-sm text-[#6a6278]">
            <p>Net cash flow is money in less supplies and postage.</p>
            <Link
              className="inline-flex min-h-10 items-center gap-1 font-semibold text-[#6743a5]"
              to={
                period.from && period.to <= today()
                  ? "/reports?range=Custom+dates&from=" +
                    period.from +
                    "&to=" +
                    period.to
                  : "/reports"
              }
            >
              Cash flow report <ArrowRight size={16} />
            </Link>
          </div>
          <Activity
            query={query}
            setQuery={setQuery}
            rows={rows}
            mode={mode}
            select={setMode}
            edit={setEditing}
          />
        </>
      )}
      {supply && (
        <SupplyForm
          supply={supply === "new" ? undefined : supply}
          close={(...dates) => {
            setEditing(null);
            if (params.has("supply")) setParams({}, { replace: true });
            showSaved("Supply purchases", dates);
          }}
        />
      )}
      {receiving && (
        <PaymentDialog
          close={(...dates) => {
            setReceiving(false);
            showSaved("Money in", dates);
          }}
        />
      )}
    </>
  );
}
