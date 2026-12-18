import { Kanban, ViewSwitch } from "./Kanban";
import { Picker } from "../../components/ui/Picker";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  PackageOpen,
  Plus,
  Printer,
  Search,
  SlidersHorizontal,
  ShoppingBag,
  X,
} from "lucide-react";
import {
  workStages,
  workStage,
  money,
  type OrderSummary,
} from "@naptime/shared";
import { api, today } from "../../lib/api";
import { Button } from "../../components/ui/button";
import {
  Heading,
  Input,
  ErrorState,
  Loading,
} from "../../components/ui/primitives";

import { PrintPipeline } from "./PrintPipeline";
import { OrderRow } from "./OrderRow";
import {
  boardStages,
  dueSoon,
  openOrder,
  outstanding,
  overdue,
  sortLabels,
  sortOrders,
  type SortKey,
} from "./orderList";
import "./orders.css";

const pageSize = 20;
export function Orders() {
  const [expanded, setExpanded] = useState(false);
  const [search, setSearch] = useState("");
  const [params, setParams] = useSearchParams();
  const board = params.get("view") === "kanban";
  const [stageFilter, setStage] = useState(
    params.get("stage") === "Enquiry" ? "Enquiry" : "",
  );
  const stage =
    board && !boardStages.some((s) => s === stageFilter) ? "" : stageFilter;
  const [payment, setPayment] = useState("");
  const [due, setDue] = useState("");
  const [page, setPage] = useState(0);
  const [key, setKey] = useState<SortKey>("reference");
  const [ascending, setAscending] = useState(false);
  const day = today();
  const q = useQuery({
    queryKey: ["orders"],
    queryFn: () => api<OrderSummary[]>("/admin/orders"),
  });
  if (q.isPending) return <Loading />;
  if (q.error)
    return <ErrorState error={q.error} retry={() => void q.refetch()} />;
  const orders = q.data;
  const activeOrders = orders.filter(openOrder);
  const visibleOrders = board ? activeOrders : orders;
  const cards = [
    {
      label: "All orders",
      value: orders.length,
      icon: ShoppingBag,
      colour: "bg-[#ede6ff] text-[#7957c3]",
      selected: !board && !stage && !payment && !due,
      apply: () => {
        if (board) setParams({}, { replace: true });
      },
    },
    {
      label: "In progress",
      value: activeOrders.length,
      icon: Printer,
      colour: "bg-[#e2f0ff] text-[#4378b7]",
      selected: board ? !stage && !payment && !due : stage === "active",
      apply: () => setStage(board ? "" : "active"),
    },
    {
      label: "Next 7 days",
      value: orders.filter((o) => dueSoon(o, day)).length,
      icon: CalendarClock,
      colour: "bg-[#ffeadc] text-[#b76239]",
      selected: due === "week",
      apply: () => setDue("week"),
    },
    {
      label: board ? "Owing on active orders" : "Outstanding",
      value: money(
        visibleOrders
          .filter(outstanding)
          .reduce((sum, o) => sum + o.balanceCents, 0),
      ),
      icon: CircleDollarSign,
      colour: "bg-[#dff4eb] text-[#258467]",
      selected: payment === "owing",
      apply: () => setPayment("owing"),
    },
  ];
  function clear() {
    setStage("");
    setPayment("");
    setDue("");
    setPage(0);
    setSearch("");
  }
  const query = search.trim().toLowerCase();
  const rows = visibleOrders.filter(
    (o) =>
      (!query ||
        [
          o.reference,
          o.customer.name,
          o.source,
          ...o.items.map((i) => i.description),
        ].some((v) => v.toLowerCase().includes(query))) &&
      (!stage ||
        (stage === "active" ? openOrder(o) : workStage(o) === stage)) &&
      (!payment ||
        (payment === "owing"
          ? outstanding(o)
          : o.stage !== "Enquiry" && o.paymentStatus === payment)) &&
      (!due ||
        (due === "week"
          ? dueSoon(o, day)
          : due === "late"
            ? overdue(o, day)
            : due === "today"
              ? openOrder(o) && o.dueDate === day
              : !o.dueDate)),
  );
  if (!board) rows.sort((a, b) => sortOrders(a, b, key, ascending));
  const current = Math.min(
    page,
    Math.max(0, Math.ceil(rows.length / pageSize) - 1),
  );
  const start = current * pageSize;
  function sort(field: SortKey) {
    setPage(0);
    setAscending(key === field ? !ascending : field !== "reference");
    setKey(field);
  }
  function column(field: SortKey) {
    const Icon = key !== field ? ArrowUpDown : ascending ? ArrowUp : ArrowDown;
    return (
      <th
        scope="col"
        aria-sort={
          key !== field ? "none" : ascending ? "ascending" : "descending"
        }
      >
        <button
          className="inline-flex items-center gap-1 hover:text-[#684ba7]"
          onClick={() => sort(field)}
        >
          {sortLabels[field]}
          <Icon
            size={13}
            className={key === field ? "text-[#674da5]" : "opacity-60"}
          />
        </button>
      </th>
    );
  }
  return (
    <>
      <Heading title="Orders">
        <ViewSwitch board={board} />
        <Button asChild className="min-h-11 px-5 shadow-sm">
          <Link to={board ? "/orders/new?view=kanban" : "/orders/new"}>
            <Plus size={19} />
            New order
          </Link>
        </Button>
      </Heading>
      <div
        className="order-counts mb-4 sm:mb-6 grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-4 xl:grid-cols-5"
        aria-label="Order totals"
      >
        {cards.map(({ label, value, icon: Icon, colour, selected, apply }) => (
          <button
            key={label}
            aria-pressed={selected}
            onClick={() => {
              clear();
              apply();
            }}
            className={
              "flex items-center gap-2.5 rounded-2xl border bg-white px-3 py-3.5 text-left transition sm:gap-4 sm:p-5 md:gap-2.5 md:p-3.5 2xl:gap-4 2xl:p-5 " +
              (selected
                ? "border-[#aa96db] ring-1 ring-[#d6c9f0]"
                : "border-[#e6e3ee] hover:border-[#bcaadb]")
            }
          >
            <span
              className={
                "grid size-9 shrink-0 place-items-center rounded-xl 2xl:size-12 " +
                colour
              }
            >
              <Icon strokeWidth={1.8} className="size-5 2xl:size-6" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-medium text-[#726c7e] xl:text-sm">
                {label}
              </span>
              <strong className="mt-0.5 block text-lg leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-2xl 2xl:text-[26px]">
                {value}
              </strong>
            </span>
          </button>
        ))}
        <PrintPipeline orders={orders} board={board} />
      </div>
      <section className="orders overflow-hidden rounded-2xl border border-[#e5e2eb] bg-white shadow-[0_3px_12px_#39295304]">
        <div
          className="order-filters"
          data-expanded={expanded}
          data-board={board}
        >
          <div className="flex min-w-0 gap-2">
            <div className="relative min-w-0 flex-1">
              <Search
                className="absolute top-1/2 left-3.5 -translate-y-1/2 text-[#898296]"
                size={17}
              />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                aria-label="Search orders"
                placeholder="Search orders…"
                className="pl-10! pr-8!"
              />
              {search && (
                <button
                  className="absolute inset-y-0 right-0 grid w-9 place-items-center"
                  aria-label="Clear search"
                  onClick={() => {
                    setPage(0);
                    setSearch("");
                  }}
                >
                  <X size={16} />
                </button>
              )}
            </div>
            <Button
              className="filter-toggle relative shrink-0 px-3 text-[#6e50ad]"
              variant="outline"
              aria-expanded={expanded}
              aria-label="Filters and sort"
              onClick={() => setExpanded(!expanded)}
            >
              <SlidersHorizontal size={17} /> Filters
              {(stage || payment || due) && (
                <span className="absolute -right-1 -top-1 size-3 rounded-full border-2 border-white bg-[#7856bc]" />
              )}
            </Button>
          </div>
          <Picker
            aria-label="Production status"
            value={stage}
            onPick={(v) => {
              setStage(v);
              setPage(0);
            }}
            choices={
              board
                ? [["", "All active stages"], ...boardStages]
                : [["", "All stages"], ["active", "In progress"], ...workStages]
            }
          />
          <Picker
            aria-label="Payment status"
            value={payment}
            onPick={(v) => {
              setPayment(v);
              setPage(0);
            }}
            choices={[
              ["", "All payments"],
              ["owing", "Outstanding"],
              "Unpaid",
              "Part paid",
              "Paid",
              "Credit",
            ]}
          />
          <Picker
            aria-label="Due date filter"
            value={due}
            onPick={(v) => {
              setDue(v);
              setPage(0);
            }}
            choices={[
              ["", "All due dates"],
              ["late", "Overdue"],
              ["today", "Due today"],
              ["week", "Next 7 days"],
              ["none", "No due date"],
            ]}
          />
          {!board && (
            <Picker
              aria-label="Sort orders"
              className="mobile-sort"
              value={key + (ascending ? "+" : "-")}
              onPick={(v) => {
                setKey(v.slice(0, -1) as SortKey);
                setAscending(v.endsWith("+"));
                setPage(0);
              }}
              choices={Object.entries(sortLabels).flatMap(([k, v]) =>
                ["-", "+"].map(
                  (d) => [k + d, v + " " + (d === "-" ? "↓" : "↑")] as const,
                ),
              )}
            />
          )}
        </div>
        {(query || stage || payment || due) && (
          <div className="flex items-center justify-between px-5 pb-4 text-sm text-[#716a7e]">
            <span>
              {rows.length} matching {rows.length === 1 ? "order" : "orders"}
            </span>
            <button className="font-semibold text-[#684ba7]" onClick={clear}>
              Clear filters
            </button>
          </div>
        )}
        {board ? (
          orders.length > 0 && <Kanban rows={rows} day={day} filter={stage} />
        ) : (
          <table aria-label="Orders">
            <thead>
              <tr>
                {column("reference")}
                {column("customer")}
                <th scope="col">Items</th>
                {column("dueDate")}
                {column("stage")}
                {column("totalCents")}
                {column("balanceCents")}
                <th aria-label="Open" />
              </tr>
            </thead>
            <tbody>
              {rows.slice(start, start + pageSize).map((o) => (
                <OrderRow key={o.id} order={o} day={day} />
              ))}
            </tbody>
          </table>
        )}
        {!rows.length && (!board || !orders.length) ? (
          <div className="flex flex-col items-center gap-3 border-t border-[#eeebf2] px-6 py-16 text-center">
            <span className="grid size-16 place-items-center rounded-full bg-[#f2edfd] text-[#8067bf]">
              <PackageOpen size={30} strokeWidth={1.6} />
            </span>
            <h2 className="display text-2xl">
              {orders.length
                ? "No matching orders"
                : "Your first order starts here"}
            </h2>
            <p className="max-w-sm text-sm text-[#726b80]">
              {orders.length
                ? "Try a different name, item or filter."
                : "Start with an enquiry or add a confirmed order. You can attach photos and notes once you’ve saved."}
            </p>
            {orders.length ? (
              <Button variant="outline" onClick={clear}>
                Clear filters
              </Button>
            ) : (
              <Button variant="outline" asChild>
                <Link to={board ? "/orders/new?view=kanban" : "/orders/new"}>
                  Create first order
                </Link>
              </Button>
            )}
          </div>
        ) : (
          !board && (
            <footer className="flex items-center justify-between border-t border-[#edeaf2] px-5 py-3 text-[13px] text-[#736c82]">
              <span>
                {start + 1}–{Math.min(start + pageSize, rows.length)} of{" "}
                {rows.length} {rows.length === 1 ? "order" : "orders"}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="min-h-8 rounded-lg p-2 disabled:opacity-40"
                  aria-label="Previous page"
                  disabled={!current}
                  onClick={() => setPage(current - 1)}
                >
                  <ChevronLeft size={15} />
                </Button>
                <Button
                  className="min-h-8 rounded-lg p-2 disabled:opacity-40"
                  variant="outline"
                  aria-label="Next page"
                  disabled={start + pageSize >= rows.length}
                  onClick={() => setPage(current + 1)}
                >
                  <ChevronRight size={15} />
                </Button>
              </div>
            </footer>
          )
        )}
      </section>
    </>
  );
}
