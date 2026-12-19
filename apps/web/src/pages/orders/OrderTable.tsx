import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import type { OrderSummary } from "@naptime/shared";
import { Button } from "../../components/ui/button";
import { Picker } from "../../components/ui/Picker";
import { OrderRow } from "./OrderRow";
import { sortLabels, sortOrders, type SortKey } from "./orderList";

const pageSize = 20;
export type OrderSort = { key: SortKey; ascending: boolean };
type SortProps = {
  completed: boolean;
  sort: OrderSort;
  onSort: (sort: OrderSort) => void;
};

function columns(completed: boolean) {
  return completed
    ? (["fulfilmentDate", "fulfilment"] as const)
    : (["dueDate", "stage"] as const);
}

export function OrderSortPicker({ completed, sort, onSort }: SortProps) {
  const fields: SortKey[] = [
    "reference",
    "customer",
    ...columns(completed),
    "totalCents",
    "balanceCents",
  ];
  return (
    <Picker
      aria-label="Sort orders"
      className={
        completed ? "mobile-sort @max-[580px]:col-span-full" : "mobile-sort"
      }
      value={sort.key + (sort.ascending ? "+" : "-")}
      onPick={(v) =>
        onSort({
          key: v.slice(0, -1) as SortKey,
          ascending: v.endsWith("+"),
        })
      }
      choices={fields.flatMap((key) => [
        [key + "-", sortLabels[key] + " ↓"] as const,
        [key + "+", sortLabels[key] + " ↑"] as const,
      ])}
    />
  );
}

export function OrderTable({
  orders,
  day,
  completed,
  page,
  setPage,
  sort: { key, ascending },
  onSort,
}: SortProps & {
  orders: OrderSummary[];
  day: string;
  page: number;
  setPage: (page: number) => void;
}) {
  const rows = [...orders].sort((a, b) => sortOrders(a, b, key, ascending));
  const current = Math.min(
    page,
    Math.max(0, Math.ceil(rows.length / pageSize) - 1),
  );
  const start = current * pageSize;
  function sort(field: SortKey) {
    onSort({
      key: field,
      ascending:
        key === field
          ? !ascending
          : field !== "reference" && field !== "fulfilmentDate",
    });
  }
  function column(field: SortKey) {
    const Icon = key !== field ? ArrowUpDown : ascending ? ArrowUp : ArrowDown;
    return (
      <th
        key={field}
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
      <table aria-label={completed ? "Completed orders" : "Orders"}>
        <thead>
          <tr>
            {column("reference")}
            {column("customer")}
            <th scope="col">Items</th>
            {columns(completed).map(column)}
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
      {rows.length > 0 && (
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
      )}
    </>
  );
}
