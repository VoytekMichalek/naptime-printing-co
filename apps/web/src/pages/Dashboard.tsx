import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import type { OrderSummary } from "@naptime/shared";
import { money, statusLabel } from "@naptime/shared";
import { api, today } from "../lib/api";
import {
  Heading,
  Panel,
  Empty,
  ErrorState,
  Loading,
  Pill,
} from "../components/ui/primitives";
export function Dashboard() {
  const q = useQuery({
    queryKey: ["summary"],
    queryFn: () =>
      api<{ enquiries: number; orders: number; products: number }>(
        "/admin/summary",
      ),
  });
  const orders = useQuery({
    queryKey: ["orders", ""],
    queryFn: () => api<OrderSummary[]>("/admin/orders"),
  });
  if (q.isPending) return <Loading />;
  if (q.error) return <ErrorState error={q.error} />;
  const work = (orders.data ?? [])
    .filter((o) => !["Completed", "Cancelled"].includes(o.stage))
    .sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"))
    .slice(0, 8);
  return (
    <>
      <Heading title="Studio overview" />
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        {[
          [q.data.enquiries, "Unread enquiries", "/enquiries"],
          [q.data.orders, "Orders in progress", "/orders"],
          [q.data.products, "Products in the shop", "/products"],
        ].map(([n, label, url]) => (
          <Link to={String(url)} key={url}>
            <Panel>
              <p className="text-sm text-stone-500">{label}</p>
              <p className="mt-3 text-4xl font-semibold">{n}</p>
            </Panel>
          </Link>
        ))}
      </div>
      <Panel>
        <h2 className="mb-5 text-lg font-semibold">Active orders</h2>
        {orders.error ? (
          <ErrorState error={orders.error} />
        ) : work.length ? (
          <div className="divide-y divide-stone-100">
            {work.map((o) => (
              <Link
                to={"/orders/" + o.id}
                key={o.id}
                className="flex flex-wrap items-center justify-between gap-3 py-4"
              >
                <div>
                  <p className="font-semibold">
                    {o.customer.name}{" "}
                    <span className="ml-2 text-xs font-normal text-stone-500">
                      {o.reference}
                    </span>
                  </p>
                  <p className="mt-1 text-sm text-stone-500">
                    {o.items.map((i) => i.description).join(", ")}
                  </p>
                </div>
                <div className="text-right">
                  <Pill>{statusLabel(o)}</Pill>
                  <p
                    className={
                      "mt-2 text-xs " +
                      (o.dueDate && o.dueDate < today()
                        ? "text-red-700"
                        : "text-stone-500")
                    }
                  >
                    {o.dueDate ?? "No due date"} · {money(o.balanceCents)}{" "}
                    remaining
                  </p>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <Empty>
            No active orders. Create an order or convert an enquiry.
          </Empty>
        )}
      </Panel>
    </>
  );
}
