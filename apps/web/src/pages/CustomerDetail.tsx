import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Mail,
  Phone,
  AtSign,
  Pencil,
  History,
  ShoppingBag,
} from "lucide-react";
import { type CustomerProfile, money } from "@naptime/shared";
import { api } from "../lib/api";
import {
  Heading,
  Modal,
  Panel,
  Empty,
  Loading,
  ErrorState,
} from "../components/ui/primitives";
import { Button } from "../components/ui/button";
import { dateLabel, timestamp, activityDetail } from "../lib/dates";
import { outstanding } from "./orders/orderList";
import { OrderStage } from "./orders/OrderRow";
import { CustomerForm, Avatar } from "./Customers";

export function CustomerDetail() {
  const { id } = useParams();
  const [editing, setEditing] = useState(false);
  const q = useQuery({
    queryKey: ["customer", id],
    queryFn: () => api<CustomerProfile>("/admin/customers/" + id),
  });
  if (q.isPending) return <Loading />;
  if (q.error)
    return <ErrorState error={q.error} retry={() => void q.refetch()} />;
  const c = q.data;
  const balance = c.orders
    .filter(outstanding)
    .reduce((sum, o) => sum + o.balanceCents, 0);
  const received = c.orders.reduce((sum, o) => sum + o.paidCents, 0);
  return (
    <div className="[overflow-wrap:anywhere]">
      <Link
        className="mb-4 inline-flex items-center text-sm text-[#6950ac]"
        to="/customers"
      >
        <ChevronLeft size={16} /> Customers
      </Link>
      <Heading title={c.name}>
        <Button asChild>
          <Link to={"/orders/new?customer=" + c.id}>
            <Plus size={18} /> New order
          </Link>
        </Button>
      </Heading>
      <div className="customer-sections">
        <Panel>
          <div className="mb-4 flex items-center justify-between gap-2">
            <Avatar name={c.name} />
            <Button
              variant="ghost"
              className="text-[#704ea9]"
              onClick={() => setEditing(true)}
            >
              <Pencil size={15} /> Edit customer
            </Button>
          </div>
          <div className="grid gap-3 text-sm text-[#645775] [&_svg]:shrink-0 [&_svg]:text-[#9275be]">
            {c.email && (
              <a
                href={"mailto:" + c.email}
                className="flex items-center gap-2 hover:underline"
              >
                <Mail size={17} />
                {c.email}
              </a>
            )}
            {c.phone && (
              <a
                href={"tel:" + c.phone.replace(/[^+0-9]/g, "")}
                className="flex items-center gap-2 hover:underline"
              >
                <Phone size={17} />
                {c.phone}
              </a>
            )}
            {c.socialContact && (
              <p className="flex items-center gap-2">
                <AtSign size={17} />
                {c.socialContact}
              </p>
            )}
            {!c.email && !c.phone && !c.socialContact && (
              <p>No contact details yet.</p>
            )}
            {c.notes && (
              <p className="rounded-xl bg-[#fff6df] p-3 whitespace-pre-wrap">
                {c.notes}
              </p>
            )}
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-3 rounded-2xl bg-[#f7f4fd] p-3 sm:p-4">
            <div>
              <dt className="text-xs text-[#756985]">Received</dt>
              <dd className="mt-1 text-lg font-semibold">{money(received)}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#756985]">Outstanding</dt>
              <dd className="mt-1 text-lg font-semibold">{money(balance)}</dd>
            </div>
          </dl>
        </Panel>
        <div className="customer-history">
          <Panel>
            <h2 className="mb-3 flex items-center gap-2">
              <ShoppingBag size={20} className="text-[#7756ad]" />
              Order history ({c.orders.length})
            </h2>
            <ul className="divide-y divide-[#eeeaf4]">
              {c.orders.map((o) => (
                <li key={o.id}>
                  <Link
                    className="block rounded-xl py-4 hover:bg-[#faf7ff] sm:px-2"
                    to={"/orders/" + o.id}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[#694aa3]">
                        {o.reference}
                      </span>
                      <OrderStage order={o} />
                      <ChevronRight
                        size={16}
                        className="ml-auto text-[#998bac]"
                      />
                    </div>
                    <p className="mt-2 font-medium">
                      {o.items
                        .map((i) => i.quantity + " × " + i.description)
                        .join(" · ")}
                    </p>
                    <p className="mt-1 text-sm text-[#766d82]">
                      {dateLabel(o.createdAt)} · {money(o.totalCents)}{" "}
                      {outstanding(o)
                        ? " · " + money(o.balanceCents) + " due"
                        : ""}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
            {!c.orders.length && <Empty>No orders yet.</Empty>}
          </Panel>
          <Panel>
            <h2 className="mb-5 flex items-center gap-2">
              <History size={21} className="text-[#7756ad]" />
              Recent activity
            </h2>
            {c.recent.length ? (
              <ol className="space-y-4">
                {c.recent.map((a) => (
                  <li
                    className="border-l-2 border-[#dfd3f4] pl-4 text-sm"
                    key={a.id}
                  >
                    <Link
                      className="font-bold text-[#6b4ca6] hover:underline"
                      to={"/orders/" + a.orderId}
                    >
                      {a.reference}
                    </Link>{" "}
                    · {a.action}
                    <p className="my-1 whitespace-pre-wrap">
                      {activityDetail(a)}
                    </p>
                    <p className="text-xs text-[#726a7d]">
                      {a.actorName} · {timestamp(a.createdAt)}
                    </p>
                  </li>
                ))}
              </ol>
            ) : (
              <Empty>Order changes will appear here.</Empty>
            )}
          </Panel>
        </div>
      </div>
      <Modal
        title="Edit customer"
        description="These contact details are shared across this customer’s orders."
        open={editing}
        onOpenChange={setEditing}
      >
        <CustomerForm customer={c} done={() => setEditing(false)} />
      </Modal>
    </div>
  );
}
