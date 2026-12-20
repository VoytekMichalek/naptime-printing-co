import { Kanban, ViewSwitch } from "./Kanban";
import { Picker } from "../../components/ui/Picker";
import { usePageState } from "../../components/StudioScreen";
import { useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import {
  CalendarClock,
  CircleDollarSign,
  PackageOpen,
  Plus,
  Printer,
  Search,
  SlidersHorizontal,
  ShoppingBag,
  X,
} from "lucide-react";
import { handover, workStage, money, type OrderSummary } from "@naptime/shared";
import { api, today } from "../../lib/api";
import { Button } from "../../components/ui/button";
import {
  Heading,
  Input,
  ErrorState,
  Loading,
} from "../../components/ui/primitives";

import { PrintPipeline } from "./PrintPipeline";
import { OrderTable, OrderSortPicker, type OrderSort } from "./OrderTable";
import {
  listStages,
  stageChoice,
  boardStages,
  dueSoon,
  openOrder,
  outstanding,
  overdue,
} from "./orderList";
import "./orders.css";

const desktop = window.matchMedia("(min-width: 64rem)");
function watchDesktop(onChange: () => void) {
  desktop.addEventListener("change", onChange);
  return () => desktop.removeEventListener("change", onChange);
}

export function Orders({ completed = false }: { completed?: boolean }) {
  const [expanded, setExpanded] = usePageState("expanded", false);
  const [search, setSearch] = usePageState("search", "");
  const [params, setParams] = useSearchParams();
  const canList = useSyncExternalStore(watchDesktop, () => desktop.matches);
  const board = !completed && (!canList || params.get("view") !== "list");
  const [stageFilter, setStage] = usePageState(
    "stageFilter",
    !completed && params.get("stage") === "Enquiry" ? "Enquiry" : "",
  );
  const stage =
    board && !boardStages.some((s) => s === stageFilter) ? "" : stageFilter;
  const [payment, setPayment] = usePageState("payment", "");
  const [due, setDue] = usePageState("due", "");
  const [method, setMethod] = usePageState("method", "");
  const [page, setPage] = usePageState("page", 0);
  const [sort, setSort] = usePageState<OrderSort>("sort", {
    key: completed ? "fulfilmentDate" : "reference",
    ascending: false,
  });
  function changeSort(value: OrderSort) {
    setSort(value);
    setPage(0);
  }
  const day = today();
  const q = useQuery({
    queryKey: ["orders"],
    queryFn: () => api<OrderSummary[]>("/admin/orders"),
  });
  if (q.isPending) return <Loading />;
  if (q.error)
    return <ErrorState error={q.error} retry={() => void q.refetch()} />;
  const orders = q.data.filter((o) => (o.stage === handover) === completed);
  const activeOrders = orders.filter(openOrder);
  const visibleOrders = board ? activeOrders : orders;
  // Both summaries and the print breakdown use the same production and due-date filters.
  const scopedOrders = visibleOrders.filter(
    (o) =>
      (!stage ||
        (stage === "active" ? openOrder(o) : workStage(o) === stage)) &&
      (!due ||
        (due === "week"
          ? dueSoon(o, day)
          : due === "late"
            ? overdue(o, day)
            : due === "today"
              ? openOrder(o) && o.dueDate === day
              : !o.dueDate)),
  );
  const cards = completed
    ? []
    : [
        ...(canList
          ? [
              {
                label: "Order list",
                value: orders.length,
                icon: ShoppingBag,
                colour: "bg-[#ede6ff] text-[#7957c3]",
                selected: !board && !stage && !due,
                apply: () => {
                  clear();
                  if (board) setParams({ view: "list" }, { replace: true });
                },
              },
            ]
          : []),
        {
          label: "In progress",
          value: activeOrders.length,
          icon: Printer,
          colour: "bg-[#e2f0ff] text-[#4378b7]",
          selected: !due && (board ? !stage : stage === "active"),
          apply: () => {
            clear();
            setStage(board ? "" : "active");
          },
        },
        {
          label: "Next 7 days",
          value: orders.filter((o) => dueSoon(o, day)).length,
          icon: CalendarClock,
          colour: "bg-[#ffeadc] text-[#b76239]",
          selected: due === "week",
          apply: () => {
            clear();
            setDue("week");
          },
        },
        {
          label: "Outstanding",
          value: money(
            scopedOrders
              .filter(outstanding)
              .reduce((sum, o) => sum + o.balanceCents, 0),
          ),
          icon: CircleDollarSign,
          colour: "bg-[#dff4eb] text-[#258467]",
          selected: payment === "owing",
          apply: () => {
            setSearch("");
            setPage(0);
            setPayment(payment === "owing" ? "" : "owing");
          },
        },
      ];
  function clear() {
    setStage("");
    setPayment("");
    setMethod("");
    setDue("");
    setPage(0);
    setSearch("");
  }
  const query = search.trim().toLowerCase();
  const rows = scopedOrders.filter(
    (o) =>
      (!query ||
        [
          o.reference,
          o.customer.name,
          o.source,
          ...o.items.map((i) => i.description),
        ].some((v) => v.toLowerCase().includes(query))) &&
      (!method || o.fulfilment === method) &&
      (!payment ||
        (payment === "owing"
          ? outstanding(o)
          : o.stage !== "Enquiry" && o.paymentStatus === payment)),
  );
  const filtered = query || stage || payment || due || method;
  return (
    <>
      {completed ? (
        <Heading
          title="Completed"
          description="Picked up and shipped orders."
        />
      ) : (
        <>
          <Heading title="Orders">
            {canList && <ViewSwitch board={board} />}
            <Button asChild className="min-h-11 px-5 shadow-sm">
              <Link to="/orders/new">
                <Plus size={19} />
                New order
              </Link>
            </Button>
          </Heading>
          <div
            className="order-counts mb-4 sm:mb-6 grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-4 xl:grid-cols-5"
            aria-label="Order totals"
          >
            {cards.map(
              ({ label, value, icon: Icon, colour, selected, apply }) => (
                <button
                  key={label}
                  aria-pressed={selected}
                  onClick={apply}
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
              ),
            )}
            <PrintPipeline
              orders={scopedOrders}
              filtered={Boolean(stage || due)}
            />
          </div>
        </>
      )}
      <section className="orders overflow-hidden rounded-2xl border border-[#e5e2eb] bg-white shadow-[0_3px_12px_#39295304]">
        <div
          className={
            completed
              ? "order-filters @[580px]:grid-cols-3! @[885px]:grid-cols-[1fr_180px_180px]!"
              : "order-filters"
          }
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
              {(stage || payment || due || method) && (
                <span className="absolute -right-1 -top-1 size-3 rounded-full border-2 border-white bg-[#7856bc]" />
              )}
            </Button>
          </div>
          {completed ? (
            <Picker
              aria-label="Fulfilment"
              value={method}
              onPick={(v) => {
                setMethod(v);
                setPage(0);
              }}
              choices={[
                ["", "All methods"],
                ["pickup", "Picked up"],
                ["postage", "Shipped"],
              ]}
            />
          ) : (
            <Picker
              aria-label="Production status"
              value={stage}
              onPick={(v) => {
                setStage(v);
                setPage(0);
              }}
              choices={
                board
                  ? [["", "All active stages"], ...boardStages.map(stageChoice)]
                  : [
                      ["", "All stages"],
                      ["active", "In progress"],
                      ...listStages.map(stageChoice),
                    ]
              }
            />
          )}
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
          {!completed && (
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
          )}
          {!board && (
            <OrderSortPicker
              completed={completed}
              sort={sort}
              onSort={changeSort}
            />
          )}
        </div>
        {filtered && (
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
          orders.length > 0 && (
            <Kanban
              rows={rows}
              day={day}
              filter={stage}
              filtered={Boolean(filtered)}
            />
          )
        ) : (
          <OrderTable
            orders={rows}
            completed={completed}
            day={day}
            sort={sort}
            onSort={changeSort}
            page={page}
            setPage={setPage}
          />
        )}
        {!rows.length && (!board || !orders.length) && (
          <div className="flex flex-col items-center gap-3 border-t border-[#eeebf2] px-6 py-16 text-center">
            <span className="grid size-16 place-items-center rounded-full bg-[#f2edfd] text-[#8067bf]">
              <PackageOpen size={30} strokeWidth={1.6} />
            </span>
            {orders.length ? (
              <>
                <h2 className="display text-2xl">No matching orders</h2>
                <p className="text-sm text-[#726b80]">
                  Try a different name, item or filter.
                </p>
                <Button variant="outline" onClick={clear}>
                  Clear filters
                </Button>
              </>
            ) : completed ? (
              <>
                <h2 className="display text-2xl">No completed orders yet</h2>
                <p className="text-sm text-[#726b80]">
                  Orders appear here when you mark them picked up or shipped.
                </p>
              </>
            ) : q.data.length ? (
              <>
                <h2 className="display text-2xl">All orders completed</h2>
                <Button variant="outline" asChild>
                  <Link to="/completed">View completed orders</Link>
                </Button>
              </>
            ) : (
              <>
                <h2 className="display text-2xl">
                  Your first order starts here
                </h2>
                <p className="max-w-sm text-sm text-[#726b80]">
                  Start with an enquiry or add a confirmed order. You can attach
                  photos and notes once you’ve saved.
                </p>
                <Button variant="outline" asChild>
                  <Link to="/orders/new">Create first order</Link>
                </Button>
              </>
            )}
          </div>
        )}
      </section>
    </>
  );
}
