import { useState } from "react";
import { useIsMutating } from "@tanstack/react-query";
import { Banknote, Wallet } from "lucide-react";
import { money, toCents, type Order } from "@naptime/shared";
import { send, today, useAction } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Calendar } from "../../components/ui/Calendar";
import {
  ErrorState,
  Field,
  Input,
  Modal,
  Panel,
} from "../../components/ui/primitives";

export function PaymentForm({
  order: o,
  close,
  back,
}: {
  order: Order;
  close: (date: string) => void;
  back?: () => void;
}) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(today);
  const [submissionId] = useState(() => crypto.randomUUID());
  const record = useAction(
    async () => {
      return send("/admin/orders/" + o.id + "/payments", {
        submissionId,
        kind: "payment",
        version: o.version,
        date,
        amountCents: toCents(amount),
        note,
      });
    },
    () => close(date),
  );
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        record.mutate();
      }}
    >
      {back && (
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
      )}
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

export function OverviewPayments({ order }: { order: Order }) {
  const [open, setOpen] = useState(false);
  const saving = useIsMutating() > 0;
  return (
    <Panel>
      <h2 className="mb-4 flex items-center gap-2">
        <Wallet size={19} className="text-[#28816e]" /> Payments
      </h2>
      <dl className="mb-4 grid gap-1.5 text-sm tabular-nums">
        <div className="flex justify-between gap-3 text-[#70667e]">
          <dt>Received, net</dt>
          <dd>{money(order.paidCents)}</dd>
        </div>
        <div className="flex justify-between gap-3 font-semibold">
          <dt>{order.balanceCents < 0 ? "Credit" : "Remaining"}</dt>
          <dd>{money(Math.abs(order.balanceCents))}</dd>
        </div>
      </dl>
      <Button className="w-full" onClick={() => setOpen(true)}>
        <Banknote size={18} /> Record payment
      </Button>
      <Modal
        title="Record payment"
        description={
          order.reference +
          " · " +
          order.customer.name +
          " · Balance " +
          money(order.balanceCents)
        }
        open={open}
        onOpenChange={(v) => {
          if (!saving) setOpen(v);
        }}
      >
        <PaymentForm order={order} close={() => setOpen(false)} />
      </Modal>
    </Panel>
  );
}
