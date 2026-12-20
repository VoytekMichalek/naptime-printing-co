import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChartNoAxesCombined,
  Clock3,
  Plus,
  ShoppingBag,
  ChevronRight,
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
import { dateLabel, paymentNote } from "../../lib/dates";
import { Button } from "../../components/ui/button";
import { Calendar } from "../../components/ui/Calendar";
import { Picker } from "../../components/ui/Picker";
import {
  Heading,
  Loading,
  Panel,
  ErrorState,
  Empty,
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

type Mode = "Activity" | "Money in" | "Supply orders" | "Unpaid" | "Expenses";
export function Finances() {
  const [params, setParams] = useSearchParams();
  const from = dateSchema.safeParse(params.get("from")).data;
  const to = dateSchema.safeParse(params.get("to")).data;
  const [range, setRange] = useState(from && to ? "Custom dates" : "All time");
  const [custom, setCustom] = useState({
    from: from ?? today().slice(0, 7) + "-01",
    to: to ?? today(),
  });
  const [mode, setMode] = useState<Mode>("Activity");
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
    setMode(view);
  }
  const {
    profit,
    received,
    spent,
    committed,
    payments,
    paid,
    pending,
    purchases,
  } = cashSummary(q.data, period);
  const supplies =
    mode === "Unpaid"
      ? pending
      : mode === "Supply orders"
        ? purchases.filter((s) => !s.postageOrderId)
        : mode === "Money in"
          ? []
          : paid;
  const rows = [
    ...(mode === "Money in" || mode === "Activity"
      ? payments.map((r) => ({ date: r.date, receipt: r, supply: null }))
      : []),
    ...supplies.map((s) => ({
      date: mode === "Supply orders" ? s.orderedOn : (s.paidOn ?? s.orderedOn),
      receipt: null,
      supply: s,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <Heading
        title="Finances"
        filter={
          <Picker
            aria-label="Finance period"
            className="sm:max-w-56"
            value={range}
            choices={[
              "All time",
              "This month",
              "Last month",
              "This year",
              "Custom dates",
            ]}
            onPick={(v) => {
              setRange(v);
              if (mode === "Unpaid") setMode("Activity");
            }}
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
            Supply order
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
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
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
              title="Cash profit"
              Icon={ChartNoAxesCombined}
              value={profit}
              tone="bg-[#ece5ff] text-[#7554b8]"
              select={() => setMode("Activity")}
              active={mode === "Activity"}
            />
            <Balance
              title="Unpaid supplies"
              Icon={Clock3}
              value={committed}
              tone="bg-[#fff1ce] text-[#855820]"
              select={() => setMode("Unpaid")}
              active={mode === "Unpaid"}
            />
          </div>
          <p className="my-4 text-sm leading-relaxed text-[#6a6278]">
            Cash profit is money in after refunds and corrections, less paid
            supplies and postage. Unpaid supplies cover all dates.
          </p>
          <Panel>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2>
                {mode === "Activity"
                  ? "Cash activity"
                  : mode === "Unpaid"
                    ? "All unpaid supplies"
                    : mode}
              </h2>
              <Picker
                aria-label="Finance view"
                className="sm:max-w-52"
                value={mode}
                onPick={(v) => setMode(v as Mode)}
                choices={[
                  "Activity",
                  "Money in",
                  "Supply orders",
                  "Expenses",
                  ["Unpaid", "Unpaid supplies"],
                ]}
              />
            </div>
            {mode === "Supply orders" && (
              <p className="mb-3 text-sm text-[#716a80]">
                Orders placed or paid in this period. Open a purchase to update
                it or mark it paid.
              </p>
            )}
            {!rows.length ? (
              <Empty>
                {mode === "Activity"
                  ? "Payments and expenses will appear here."
                  : "No matching entries."}
              </Empty>
            ) : (
              <ul
                key={mode}
                className="finance-entries divide-y divide-[#eeebf4]"
              >
                {rows.map(({ receipt: r, supply: s, date }) => {
                  const amount = r ? r.amountCents : -s.totalCents;
                  const incoming = amount >= 0;
                  const Arrow = incoming ? ArrowDownLeft : ArrowUpRight;
                  const type = r
                    ? r.kind === "reversal"
                      ? "Correction"
                      : r.kind === "refund"
                        ? "Refund"
                        : "Payment"
                    : s.status === "Ordered"
                      ? "Unpaid"
                      : s.status;
                  const item = (
                    <>
                      <span
                        className={
                          "hidden size-10 shrink-0 place-items-center rounded-xl sm:grid " +
                          (incoming
                            ? "bg-[#e5f6ee] text-[#27745b]"
                            : "bg-[#ffebe0] text-[#a4512c]")
                        }
                      >
                        <Arrow size={19} />
                      </span>
                      <span className="grid min-w-0 flex-1 gap-1">
                        <strong className="text-[15px] [overflow-wrap:anywhere]">
                          {r ? r.customer : s.supplier}
                        </strong>
                        <span className="text-xs text-[#766a88] [overflow-wrap:anywhere] sm:text-sm">
                          {dateLabel(date)}{" "}
                          {r
                            ? " · " + r.reference
                            : s.reference
                              ? " · " + s.reference
                              : ""}
                        </span>
                        <span className="line-clamp-2 text-sm text-[#645873] [overflow-wrap:anywhere]">
                          {r ? paymentNote(r.note) : s.description}
                        </span>
                      </span>
                      <span className="grid max-w-[44%] gap-1 text-right tabular-nums [overflow-wrap:anywhere]">
                        <strong className={incoming ? "text-[#1d7759]" : ""}>
                          {s && s.status !== "Paid"
                            ? money(s.totalCents)
                            : money(amount)}
                        </strong>
                        <span
                          className={
                            "text-xs font-semibold " +
                            (type === "Unpaid"
                              ? "text-[#9d571c]"
                              : "text-[#766a88]")
                          }
                        >
                          {type}
                        </span>
                      </span>
                      <ChevronRight
                        size={16}
                        className="shrink-0 text-[#968ba9]"
                      />
                    </>
                  );
                  const style =
                    "flex w-full items-center gap-2 rounded-xl py-4 text-left hover:bg-[#faf7ff] sm:gap-4 sm:px-3";
                  return (
                    <li key={r ? r.id : s.id}>
                      {r || s.postageOrderId ? (
                        <Link
                          className={style}
                          to={
                            r
                              ? "/orders/" + r.orderId + "?tab=payments"
                              : "/orders/" + s.postageOrderId
                          }
                        >
                          {item}
                        </Link>
                      ) : (
                        <button className={style} onClick={() => setEditing(s)}>
                          {item}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </>
      )}
      {supply && (
        <SupplyForm
          supply={supply === "new" ? undefined : supply}
          close={(...dates) => {
            setEditing(null);
            if (params.has("supply")) setParams({}, { replace: true });
            showSaved("Supply orders", dates);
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
