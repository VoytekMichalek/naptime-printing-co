import { useState } from "react";
import { useIsMutating, useQuery } from "@tanstack/react-query";
import { dateLabel } from "../../lib/dates";
import { PaymentForm } from "../orders/PaymentForm";
import { ChevronRight, PackageCheck, Search } from "lucide-react";
import {
  money,
  statusLabel,
  toCents,
  type Order,
  type Supply,
  type OrderSummary,
} from "@naptime/shared";
import { api, send, today, useAction } from "../../lib/api";
import {
  Field,
  Input,
  Textarea,
  ErrorState,
  Modal,
  Loading,
  Empty,
} from "../../components/ui/primitives";
import { Calendar } from "../../components/ui/Calendar";
import { Button } from "../../components/ui/button";
import { outstanding } from "../orders/orderList";

type Close = { close: (...savedDates: string[]) => void };
export function SupplyForm({ supply, close }: { supply?: Supply } & Close) {
  const [submissionId] = useState(() => crypto.randomUUID());
  const [supplier, setSupplier] = useState(supply?.supplier ?? "");
  const [description, setDescription] = useState(supply?.description ?? "");
  const [reference, setReference] = useState(supply?.reference ?? "");
  const [amount, setAmount] = useState(
    supply ? (supply.totalCents / 100).toFixed(2) : "",
  );
  const [date, setDate] = useState(
    supply?.paidOn ?? supply?.orderedOn ?? today(),
  );
  const [cancelled, setCancelled] = useState(supply?.status === "Cancelled");
  // Keep an older purchase's original order date when a separate payment date was recorded.
  const earlierOrder =
    supply?.paidOn && supply.orderedOn !== supply.paidOn
      ? supply.orderedOn
      : null;
  const orderedOn = earlierOrder ?? date;
  const invalid = !cancelled && date < orderedOn;
  const save = useAction(
    async () => {
      const data = {
        supplier,
        description,
        reference,
        orderedOn,
        paidOn: cancelled ? null : date,
        status: cancelled ? "Cancelled" : "Paid",
        totalCents: toCents(amount),
      };
      if (supply)
        return send(
          "/admin/finances/supplies/" + supply.id,
          { ...data, version: supply.version },
          "PUT",
        );
      return send("/admin/finances/supplies", { ...data, submissionId });
    },
    () => close(cancelled ? orderedOn : date),
  );
  return (
    <Modal
      title={supply ? "Edit purchase" : "Record purchase"}
      description="Enter what you paid for supplies, including delivery."
      open
      onOpenChange={(v) => {
        if (!v && !save.isPending) close();
      }}
    >
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <Field label="Supplier">
          <Input
            required
            placeholder="Where did you buy it?"
            maxLength={160}
            value={supplier}
            onChange={(e) => setSupplier(e.target.value)}
          />
        </Field>
        <Field label="Supplies">
          <Textarea
            required
            rows={2}
            placeholder="e.g. 3 rolls of white vinyl and transfer tape"
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
        <div className="grid gap-3 min-[460px]:grid-cols-2">
          <Field label="Amount paid (AUD)">
            <Input
              required
              inputMode="decimal"
              type="number"
              min="0.01"
              max="1000000"
              step="0.01"
              value={amount}
              placeholder="Including delivery"
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
          <Field label="Invoice or reference (optional)">
            <Input
              maxLength={200}
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="Receipt number"
            />
          </Field>
          <Field
            label="Purchase date"
            error={
              invalid
                ? "Choose a payment date on or after the original order date."
                : undefined
            }
          >
            <Calendar required value={date} onPick={setDate} />
          </Field>
        </div>
        {earlierOrder && (
          <p className="text-sm text-[#716580]">
            Originally ordered on {dateLabel(earlierOrder)}.
          </p>
        )}
        {supply && (
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={cancelled}
              onChange={(e) => setCancelled(e.target.checked)}
            />
            Cancelled purchase · exclude from expenses
          </label>
        )}
        {save.error && <ErrorState error={save.error} />}
        <Button
          disabled={
            save.isPending || invalid || !supplier.trim() || !description.trim()
          }
        >
          <PackageCheck size={17} />
          {save.isPending ? "Saving…" : "Save purchase"}
        </Button>
      </form>
    </Modal>
  );
}

function RecordPayment({
  orderId,
  close,
  back,
}: { orderId: string; back: () => void } & Close) {
  const order = useQuery({
    queryKey: ["order", orderId],
    queryFn: () => api<Order>("/admin/orders/" + orderId),
  });
  if (order.isPending) return <Loading />;
  if (order.error) return <ErrorState error={order.error} />;
  return <PaymentForm order={order.data} back={back} close={close} />;
}
export function PaymentDialog({
  close,
  initialOrderId = "",
}: Close & { initialOrderId?: string }) {
  const saving = useIsMutating() > 0;
  const [search, setSearch] = useState("");
  const [id, setId] = useState(initialOrderId);
  const orders = useQuery({
    enabled: !id,
    queryKey: ["orders"],
    queryFn: () => api<OrderSummary[]>("/admin/orders"),
  });
  const matches = orders.data
    ?.filter(
      (o) =>
        o.stage !== "Cancelled" &&
        (o.customer.name + " " + o.reference)
          .toLowerCase()
          .includes(search.trim().toLowerCase()),
    )
    .sort((a, b) => Number(outstanding(b)) - Number(outstanding(a)));
  return (
    <Modal
      title="Record payment"
      description={
        id
          ? "Check the order and enter the amount you received."
          : "Choose the customer order for a payment or deposit you’ve received."
      }
      open
      onOpenChange={(v) => {
        if (!v && !saving) close();
      }}
    >
      {id ? (
        <RecordPayment orderId={id} close={close} back={() => setId("")} />
      ) : (
        <>
          <div className="relative mb-3">
            <Search
              className="absolute left-3 top-3.5 text-[#9285a7]"
              size={17}
            />
            <Input
              className="pl-10!"
              value={search}
              type="search"
              aria-label="Find order"
              placeholder="Search orders or customers…"
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {orders.isPending ? (
            <Loading />
          ) : orders.error ? (
            <ErrorState error={orders.error} />
          ) : !matches?.length ? (
            <Empty>
              {search
                ? "No orders found."
                : "Add an order to record its first payment."}
            </Empty>
          ) : (
            <div className="max-h-[52dvh] divide-y divide-[#eee8f4] overflow-auto">
              {matches.map((o) => (
                <button
                  key={o.id}
                  className="flex w-full items-center gap-3 rounded-xl p-3 text-left text-sm hover:bg-[#f8f5fd]"
                  onClick={() => setId(o.id)}
                >
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate">
                      {o.customer.name}
                    </strong>
                    <span className="text-xs text-[#796d8c]">
                      {o.reference} · {statusLabel(o)}
                    </span>
                  </span>
                  <span>{money(o.balanceCents)}</span>
                  <ChevronRight size={16} />
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
