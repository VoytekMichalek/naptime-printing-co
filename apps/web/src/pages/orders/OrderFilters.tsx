import { useId, useLayoutEffect, useRef } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { readyForHandover } from "@naptime/shared";
import { usePageState } from "../../components/StudioScreen";
import { Picker } from "../../components/ui/Picker";
import { Input } from "../../components/ui/primitives";
import { OrderSortPicker, type OrderSort } from "./OrderTable";
import { handoverMethods, productionChoices, stageChoice } from "./orderList";
import "./order-filters.css";

export const emptyFilters = {
  search: "",
  stage: "",
  method: "",
  payment: "",
  due: "",
};
export type Filters = typeof emptyFilters;

export function OrderFilters({
  completed,
  board,
  filters,
  onChange,
  sort,
  onSort,
}: {
  completed: boolean;
  board: boolean;
  filters: Filters;
  onChange: (changes: Partial<Filters>) => void;
  sort: OrderSort;
  onSort: (sort: OrderSort) => void;
}) {
  const { stage, payment, due, method, search } = filters;
  const [expanded, setExpanded] = usePageState("expanded", false);
  const [searchOpen, setSearchOpen] = usePageState("searchOpen", false);
  const focusRequested = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const searchId = useId();
  const optionsId = useId();
  const quick = completed
    ? handoverMethods
    : [stageChoice("Approved"), stageChoice(readyForHandover)];
  const current = completed ? method : stage;
  const extraFilters =
    payment || due || (current && !quick.some(([key]) => key === current));

  // Restoring an open search after visiting an order should leave scroll and focus alone.
  useLayoutEffect(() => {
    if (searchOpen && focusRequested.current) {
      input.current?.focus();
      focusRequested.current = false;
    }
  }, [searchOpen]);
  function toggleSearch() {
    if (searchOpen) {
      onChange({ search: "" });
      searchButton.current?.focus();
    } else focusRequested.current = true;
    setSearchOpen(!searchOpen);
  }
  return (
    <div className="order-filters">
      <div className="order-shortcuts">
        {quick.map(([key, label]) => (
          <button
            key={key}
            className="queue-filter"
            aria-pressed={current === key}
            onClick={() => {
              const value = current === key ? "" : key;
              onChange(completed ? { method: value } : { stage: value });
            }}
          >
            {label}
          </button>
        ))}
        <button
          ref={searchButton}
          className="search-toggle"
          aria-label={searchOpen ? "Close search" : "Show search"}
          aria-expanded={searchOpen}
          aria-controls={searchId}
          onClick={toggleSearch}
        >
          {searchOpen ? <X size={18} /> : <Search size={18} />}
        </button>
        <button
          className="filter-toggle"
          aria-expanded={expanded}
          aria-controls={optionsId}
          aria-label="Filters and sort"
          onClick={() => setExpanded(!expanded)}
        >
          <SlidersHorizontal size={17} /> <span>Filters</span>
          {extraFilters && (
            <span className="absolute -right-1 -top-1 size-3 rounded-full border-2 border-white bg-[#7856bc]" />
          )}
        </button>
      </div>
      <div id={searchId} className="relative" hidden={!searchOpen}>
        <Search
          className="absolute top-1/2 left-3.5 -translate-y-1/2 text-[#898296]"
          size={17}
        />
        <Input
          ref={input}
          value={search}
          onChange={(e) => onChange({ search: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Escape") toggleSearch();
          }}
          aria-label="Search orders"
          placeholder="Search orders…"
          className="pl-10! pr-11!"
        />
        {search && (
          <button
            className="absolute inset-y-0 right-0 grid w-11 place-items-center"
            aria-label="Clear search"
            onClick={() => {
              onChange({ search: "" });
              input.current?.focus();
            }}
          >
            <X size={16} />
          </button>
        )}
      </div>
      <div id={optionsId} className="order-options" hidden={!expanded}>
        {completed ? (
          <Picker
            aria-label="Fulfilment"
            value={method}
            onPick={(method) => onChange({ method })}
            choices={[["", "All methods"], ...handoverMethods]}
          />
        ) : (
          <Picker
            aria-label="Production status"
            value={stage}
            onPick={(stage) => onChange({ stage })}
            choices={[
              ["", board ? "All active stages" : "All stages"],
              ["active", "In progress"],
              ...productionChoices,
              ...(board ? [] : ["Cancelled"]),
            ]}
          />
        )}
        <Picker
          aria-label="Payment status"
          value={payment}
          onPick={(payment) => onChange({ payment })}
          choices={[
            ["", "All payments"],
            ...(completed
              ? []
              : [["owing", "Outstanding"] as const, "Unpaid", "Part paid"]),
            "Paid",
            "Credit",
          ]}
        />
        {completed ? (
          <Picker
            aria-label="Completed date filter"
            value={due}
            onPick={(due) => onChange({ due })}
            choices={[
              ["", "All completion dates"],
              ["recent", "Last 7 days"],
            ]}
          />
        ) : (
          <Picker
            aria-label="Due date filter"
            value={due}
            onPick={(due) => onChange({ due })}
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
          <OrderSortPicker completed={completed} sort={sort} onSort={onSort} />
        )}
      </div>
    </div>
  );
}
