import { useState } from "react";
import { useIsMutating, useQuery } from "@tanstack/react-query";
import { Banknote, ChevronRight, PackageCheck, Search } from "lucide-react";
import {
  money,
  toCents,
  supplyStatuses,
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
import { Picker } from "../../components/ui/Picker";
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
  const [orderedOn, setOrderedOn] = useState(supply?.orderedOn ?? today());
  const [paidOn, setPaidOn] = useState(supply?.paidOn ?? today());
  const [status, setStatus] = useState<Supply["status"]>(
    supply?.status ?? "Ordered",
  );
  const invalid = status === "Paid" && paidOn < orderedOn;
  const save = useAction(
    async () => {
      const data = {
        supplier,
        description,
        reference,
        orderedOn,
        paidOn: status === "Paid" ? paidOn : null,
        status,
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
    () => close(orderedOn, ...(status === "Paid" ? [paidOn] : [])),
  );
  return (
    <Modal
      title={supply ? "Edit supply order" : "New supply order"}
      description="Record a purchase for the studio. Nothing is sent to the supplier."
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
            placeholder="Where did you order from?"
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
          <Field label="Order total (AUD)">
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
          <Field label="Order date">
            <Calendar required value={orderedOn} onPick={setOrderedOn} />
          </Field>
          <Field label="Supply status">
            <Picker
              value={status}
              choices={supply ? supplyStatuses : ["Ordered", "Paid"]}
              onPick={(v) => setStatus(v as Supply["status"])}
            />
          </Field>
          {status === "Paid" && (
            <Field
              label="Paid on"
              error={
                invalid
                  ? "Choose a date on or after the order date."
                  : undefined
              }
            >
              <Calendar required value={paidOn} onPick={setPaidOn} />
            </Field>
          )}
        </div>
        <p className="rounded-xl bg-[#f5f1fc] px-3 py-2 text-sm text-[#715d88]">
          {status === "Paid"
            ? "Counted as spending on the payment date."
            : status === "Ordered"
              ? "Shown as unpaid until you mark it paid."
              : "Excluded from spending and unpaid supplies."}
        </p>
        {save.error && <ErrorState error={save.error} />}
        <Button
          disabled={
            save.isPending || invalid || !supplier.trim() || !description.trim()
          }
        >
          <PackageCheck size={17} />
          {save.isPending ? "Saving…" : "Save supply order"}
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
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(today);
  const [submissionId] = useState(() => crypto.randomUUID());
  const record = useAction(
    async () => {
      if (!order.data) return;
      return send("/admin/orders/" + orderId + "/payments", {
        submissionId,
        kind: "payment",
        version: order.data.version,
        date,
        amountCents: toCents(amount),
        note,
      });
    },
    () => close(date),
  );
  if (order.isPending) return <Loading />;
  if (order.error) return <ErrorState error={order.error} />;
  const o = order.data;
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        record.mutate();
      }}
    >
      <button
        type="button"
        disabled={record.isPending}
        onClick={back}
        className="grid w-full gap-1 rounded-xl bg-[#f4effc] p-3 text-left text-sm text-[#654e93] [overflow-wrap:anywhere]"
      >
        <strong>
          {o.reference} · {o.customer.name}
        </strong>
        <span>Balance {money(o.balanceCents)} · Change order</span>
      </button>
      <Field label="Amount received (AUD)">
        <Input
          type="number"
          inputMode="decimal"
          step="0.01"
          min="0.01"
          max="1000000"
          required
          placeholder="0.00"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </Field>
      {o.balanceCents > 0 && (
        <Button
          type="button"
          variant="outline"
          onClick={() => setAmount((o.balanceCents / 100).toFixed(2))}
        >
          Use balance {money(o.balanceCents)}
        </Button>
      )}
      <Field label="Payment date">
        <Calendar required value={date} onPick={setDate} />
      </Field>
      <Field label="Payment reference (optional)">
        <Input
          value={note}
          maxLength={1000}
          placeholder="e.g. Bank transfer"
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      {record.error && <ErrorState error={record.error} />}
      <Button disabled={record.isPending}>
        <Banknote size={18} />
        {record.isPending ? "Saving…" : "Save payment"}
      </Button>
    </form>
  );
}
export function PaymentDialog({ close }: Close) {
  const saving = useIsMutating() > 0;
  const [search, setSearch] = useState("");
  const [id, setId] = useState("");
  const orders = useQuery({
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
      description="Choose the customer order for a payment or deposit you’ve received."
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
                      {o.reference} · {o.stage}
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
