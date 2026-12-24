import { Kanban, ViewSwitch } from "./Kanban";
import { OrderFilters, emptyFilters, type Filters } from "./OrderFilters";
import { CompletedBoard } from "./CompletedBoard";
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
  CheckCircle2,
  ShoppingBag,
} from "lucide-react";
import {
  isCompleted,
  sum,
  workStage,
  money,
  offsetDate,
  type OrderSummary,
} from "@naptime/shared";
import { api, today } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Heading, ErrorState, Loading } from "../../components/ui/primitives";

import { PrintPipeline } from "./PrintPipeline";
import { OrderTable, type OrderSort } from "./OrderTable";
import { dueSoon, openOrder, outstanding, overdue } from "./orderList";
import "./orders.css";

const desktop = window.matchMedia("(min-width: 64rem)");
function watchDesktop(onChange: () => void) {
  desktop.addEventListener("change", onChange);
  return () => desktop.removeEventListener("change", onChange);
}

export function Orders({ completed = false }: { completed?: boolean }) {
  const [params, setParams] = useSearchParams();
  const canList = useSyncExternalStore(watchDesktop, () => desktop.matches);
  const board = !canList || params.get("view") !== "list";
  const [filters, setFilters] = usePageState("filters", {
    ...emptyFilters,
    stage: !completed && params.get("stage") === "Enquiry" ? "Enquiry" : "",
  });
  const { search, payment, due, method, stage: stageFilter } = filters;
  const stage = board && stageFilter === "Cancelled" ? "" : stageFilter;
  function changeFilters(changes: Partial<Filters>) {
    setFilters({ ...filters, stage, ...changes });
    setPage(0);
  }
  function clear() {
    changeFilters(emptyFilters);
  }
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
  const orders = q.data.filter((o) => isCompleted(o) === completed);
  const activeOrders = orders.filter(openOrder);
  const visibleOrders =
    board && !completed
      ? orders.filter((o) => o.stage !== "Cancelled")
      : orders;
  const weekStart = offsetDate(day, -6);
  const recent = (o: OrderSummary) =>
    o.fulfilmentDate !== null &&
    o.fulfilmentDate >= weekStart &&
    o.fulfilmentDate <= day;
  // Keep payment totals and print work scoped to the selected queue and dates.
  const scopedOrders = visibleOrders.filter((o) =>
    completed
      ? (!method || o.fulfilment === method) && (!due || recent(o))
      : (!stage ||
          (stage === "active" ? openOrder(o) : workStage(o) === stage)) &&
        (!due ||
          (due === "week"
            ? dueSoon(o, day)
            : due === "late"
              ? overdue(o, day)
              : due === "today"
                ? openOrder(o) && o.dueDate === day
                : openOrder(o) && !o.dueDate)),
  );
  const cards = [
    ...(completed
      ? [
          {
            label: "All completed",
            value: orders.length,
            icon: ShoppingBag,
            colour: "bg-[#ede6ff] text-[#7957c3]",
            selected: !due && !payment && !method && !search,
            apply: clear,
          },
          {
            label: "Last 7 days",
            value: orders.filter(recent).length,
            icon: CalendarClock,
            colour: "bg-[#ffeadc] text-[#b76239]",
            selected: due === "recent",
            apply: () => changeFilters({ ...emptyFilters, due: "recent" }),
          },
          {
            label: "Paid",
            value: scopedOrders.filter((o) => o.paymentStatus === "Paid")
              .length,
            icon: CheckCircle2,
            colour: "bg-[#e2f0ff] text-[#4378b7]",
            selected: payment === "Paid",
            apply: () =>
              changeFilters({
                search: "",
                payment: payment === "Paid" ? "" : "Paid",
              }),
          },
        ]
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
            selected:
              !due &&
              (stage === "active" ||
                (board &&
                  !stage &&
                  activeOrders.length === visibleOrders.length)),
            apply: () => {
              changeFilters({
                ...emptyFilters,
                stage:
                  board &&
                  (stage === "active" ||
                    activeOrders.length === visibleOrders.length)
                    ? ""
                    : "active",
              });
            },
          },
          {
            label: "Next 7 days",
            value: orders.filter((o) => dueSoon(o, day)).length,
            icon: CalendarClock,
            colour: "bg-[#ffeadc] text-[#b76239]",
            selected: due === "week",
            apply: () => {
              changeFilters({ ...emptyFilters, due: "week" });
            },
          },
        ]),
    completed
      ? {
          label: "Credit",
          value: money(sum(scopedOrders, (o) => -o.balanceCents)),
          icon: CircleDollarSign,
          colour: "bg-[#dff4eb] text-[#258467]",
          selected: payment === "Credit",
          apply: () =>
            changeFilters({
              search: "",
              payment: payment === "Credit" ? "" : "Credit",
            }),
        }
      : {
          label: "Outstanding",
          value: money(
            sum(scopedOrders.filter(outstanding), (o) => o.balanceCents),
          ),
          icon: CircleDollarSign,
          colour: "bg-[#dff4eb] text-[#258467]",
          selected: payment === "owing",
          apply: () => {
            changeFilters({
              search: "",
              payment: payment === "owing" ? "" : "owing",
            });
          },
        },
  ];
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
      (!payment ||
        (payment === "owing"
          ? outstanding(o)
          : o.stage !== "Enquiry" && o.paymentStatus === payment)),
  );
  const filtered = query || stage || payment || due || method;
  return (
    <>
      <Heading title={completed ? "Completed" : "Orders"}>
        {canList && <ViewSwitch board={board} />}
        {!completed && (
          <Button asChild className="min-h-11 px-5 shadow-sm">
            <Link to="/orders/new">
              <Plus size={19} />
              New order
            </Link>
          </Button>
        )}
      </Heading>
      <div
        className={
          "order-counts mb-4 sm:mb-6 grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-4 " +
          (completed ? "" : "xl:grid-cols-5")
        }
        aria-label="Order totals"
      >
        {cards.map(({ label, value, icon: Icon, colour, selected, apply }) => (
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
        ))}
        {!completed && (
          <PrintPipeline
            orders={scopedOrders}
            filtered={Boolean(stage || due)}
          />
        )}
      </div>
      <section className="orders overflow-hidden rounded-2xl border border-[#e5e2eb] bg-white shadow-[0_3px_12px_#39295304]">
        <OrderFilters
          completed={completed}
          board={board}
          filters={{ ...filters, stage }}
          onChange={changeFilters}
          sort={sort}
          onSort={changeSort}
        />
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
          completed ? (
            rows.length > 0 && (
              <CompletedBoard rows={rows} day={day} method={method} />
            )
          ) : (
            orders.length > 0 && (
              <Kanban
                rows={rows}
                day={day}
                filter={stage}
                filtered={Boolean(filtered)}
              />
            )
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
        {!rows.length && (!board || completed || !orders.length) && (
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
                  Orders appear here after pickup or shipping and full payment.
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
