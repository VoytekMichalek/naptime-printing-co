import { dateLabel, paymentNote } from "../../lib/dates";
import { Wallet } from "lucide-react";
import { SectionTitle } from "../../components/ui/primitives";
import { Calendar } from "../../components/ui/Calendar";
import { Picker } from "../../components/ui/Picker";
import { useRef, useState } from "react";
import { money, toCents, type Order, type Payment } from "@naptime/shared";
import { send, useAction, today } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Panel, Field, Input, Modal } from "../../components/ui/primitives";
export function Payments({ order: o }: { order: Order }) {
  const [kind, setKind] = useState("payment"),
    [amount, setAmount] = useState(""),
    [date, setDate] = useState(today()),
    [note, setNote] = useState(""),
    [reversing, setReversing] = useState<Payment | null>(null);
  const submission = useRef(crypto.randomUUID());
  const action = useAction(
    () =>
      send("/admin/orders/" + o.id + "/payments", {
        submissionId: submission.current,
        kind,
        amountCents: toCents(amount),
        date,
        note,
        version: o.version,
      }),
    () => {
      submission.current = crypto.randomUUID();
      setAmount("");
      setNote("");
    },
  );
  const reverseId = useRef(crypto.randomUUID());
  const reverse = useAction(
    () =>
      send("/admin/orders/" + o.id + "/payments", {
        submissionId: reverseId.current,
        kind: "reversal",
        reversesId: reversing?.id,
        amountCents: Math.abs(reversing!.amountCents),
        date: today(),
        note:
          "Correction: reversal of entry dated " + dateLabel(reversing!.date),
        version: o.version,
      }),
    () => {
      reverseId.current = crypto.randomUUID();
      setReversing(null);
    },
  );
  return (
    <Panel>
      <div className="entry-title">
        <SectionTitle
          icon={Wallet}
          title="Payments & balance"
          tone="bg-[#dcf4ed] text-[#28816e]"
        />
      </div>
      <div className="my-5 grid grid-cols-3 gap-2 rounded-2xl bg-[#f6f2fc] p-3 sm:p-5 [overflow-wrap:anywhere]">
        <div>
          <p className="text-xs text-stone-500">Agreed total</p>
          <p className="mt-1 text-base sm:text-xl font-semibold">
            {money(o.totalCents)}
          </p>
        </div>
        <div>
          <p className="text-xs text-stone-500">Received, net</p>
          <p className="mt-1 text-base sm:text-xl font-semibold">
            {money(o.paidCents)}
          </p>
        </div>
        <div>
          <p className="text-xs text-stone-500">
            {o.balanceCents < 0 ? "Credit" : "Remaining"}
          </p>
          <p className="mt-1 text-base sm:text-xl font-semibold">
            {money(Math.abs(o.balanceCents))}
          </p>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="stacked payments">
          <thead>
            <tr>
              <th>Date</th>
              <th>Entry</th>
              <th>Amount</th>
              <th>Note</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {o.payments.map((p) => (
              <tr key={p.id}>
                <td className="whitespace-nowrap">{dateLabel(p.date)}</td>
                <td>{p.kind}</td>
                <td>{money(p.amountCents)}</td>
                <td>{paymentNote(p.note)}</td>
                <td>
                  {p.kind !== "reversal" &&
                    !o.payments.some((x) => x.reversesId === p.id) && (
                      <Button variant="ghost" onClick={() => setReversing(p)}>
                        Reverse
                      </Button>
                    )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!o.payments.length && (
          <p className="text-sm text-[#776f85]">No payments recorded.</p>
        )}
      </div>
      <form
        data-swipe-blocked={Boolean(amount || note)}
        className="mt-5 grid gap-4 md:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          action.mutate();
        }}
      >
        <Field label="Entry type">
          <Picker
            value={kind}
            onPick={(v) => {
              setKind(v);
              submission.current = crypto.randomUUID();
            }}
            choices={[
              ["payment", "Payment / deposit received"],
              ["refund", "Refund sent"],
            ]}
          />
        </Field>
        <Field label="Amount (AUD)">
          <Input
            required
            type="number"
            placeholder="0.00"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value);
              submission.current = crypto.randomUUID();
            }}
          />
        </Field>
        <Field label="Date">
          <Calendar
            required
            value={date}
            onPick={(v) => {
              setDate(v);
              submission.current = crypto.randomUUID();
            }}
          />
        </Field>
        <Field label="Reference / note">
          <Input
            value={note}
            placeholder="e.g. Bank transfer"
            maxLength={1000}
            onChange={(e) => {
              setNote(e.target.value);
              submission.current = crypto.randomUUID();
            }}
          />
        </Field>
        <Button disabled={action.isPending} className="justify-self-start">
          Record {kind}
        </Button>
      </form>
      <p className="mt-4 text-xs text-stone-500">
        Record transfers you have checked in your bank account. To correct an
        entry, reverse it and add the right one.
      </p>
      <Modal
        title="Reverse this entry?"
        description="The original stays in the history. A matching opposite entry will correct the balance."
        open={!!reversing}
        onOpenChange={(v) => {
          if (!v) setReversing(null);
        }}
      >
        <Button
          variant="destructive"
          disabled={reverse.isPending}
          onClick={() => reverse.mutate()}
        >
          Reverse {money(Math.abs(reversing?.amountCents ?? 0))}
        </Button>
      </Modal>
    </Panel>
  );
}
