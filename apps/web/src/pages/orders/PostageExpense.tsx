import { useState } from "react";
import { Receipt } from "lucide-react";
import { money, toCents, type Order } from "@naptime/shared";
import { send, today, useAction } from "../../lib/api";
import { dateLabel } from "../../lib/dates";
import { Button } from "../../components/ui/button";
import { Calendar } from "../../components/ui/Calendar";
import {
  ErrorState,
  Field,
  Input,
  Modal,
} from "../../components/ui/primitives";

export function PostageExpense({ order }: { order: Order }) {
  const [open, setOpen] = useState(false);
  const saved = order.postageExpense;
  if (order.fulfilment !== "postage" && !saved) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f8f6fc] p-3 text-sm">
      {saved && (
        <div>
          <strong>Postage expense · {money(saved.totalCents)}</strong>
          <p className="mt-1 text-xs text-[#6b617b]">
            Paid {dateLabel(saved.paidOn)}
          </p>
        </div>
      )}
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        <Receipt size={16} />
        {saved ? "Edit postage expense" : "Add postage expense"}
      </Button>
      {open && <ExpenseDialog order={order} close={() => setOpen(false)} />}
    </div>
  );
}

function ExpenseDialog({ order, close }: { order: Order; close: () => void }) {
  const saved = order.postageExpense;
  const [amount, setAmount] = useState(
    saved ? (saved.totalCents / 100).toFixed(2) : "",
  );
  const [paidOn, setPaidOn] = useState(
    () => saved?.paidOn ?? order.fulfilmentDate ?? today(),
  );
  const [removing, setRemoving] = useState(false);
  const save = useAction(
    async () =>
      send(
        "/admin/orders/" + order.id + "/postage-expense",
        {
          version: order.version,
          expense: removing ? null : { amountCents: toCents(amount), paidOn },
        },
        "PUT",
      ),
    close,
  );

  return (
    <Modal
      open
      title={removing ? "Remove postage expense?" : "Postage expense"}
      description={
        removing && saved
          ? "This will remove " +
            money(saved.totalCents) +
            " from your expenses in Transactions and Reports."
          : "Record what you paid to send this order. It counts as an expense in Transactions and leaves the customer’s balance unchanged."
      }
      onOpenChange={(v) => {
        if (!v && !save.isPending) close();
      }}
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        {!removing && (
          <>
            <p className="rounded-xl bg-[#f7f5fc] p-3 text-sm">
              Postage charged to customer ·{" "}
              <strong>{money(order.postageCents)}</strong>
            </p>
            <Field label="Actual postage cost (AUD)">
              <Input
                type="number"
                inputMode="decimal"
                min="0.01"
                max="1000000"
                step="0.01"
                placeholder="0.00"
                required
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
              />
            </Field>
            <Field label="Paid on">
              <Calendar value={paidOn} required onPick={setPaidOn} />
            </Field>
          </>
        )}
        {save.error && <ErrorState error={save.error} />}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {saved && (
            <Button
              type="button"
              variant="ghost"
              disabled={save.isPending}
              onClick={() => setRemoving(!removing)}
            >
              {removing ? "Keep expense" : "Remove expense"}
            </Button>
          )}
          <Button
            type="submit"
            variant={removing ? "destructive" : "default"}
            disabled={save.isPending}
          >
            {save.isPending
              ? "Saving…"
              : removing
                ? "Confirm removal"
                : "Save expense"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
