import { useState } from "react";
import { Check, Printer } from "lucide-react";
import type { Order, OrderItem } from "@naptime/shared";
import { send, useAction } from "../../lib/api";
import { Button } from "../../components/ui/button";
import {
  ErrorState,
  Field,
  Input,
  Modal,
} from "../../components/ui/primitives";

type Update = {
  item: OrderItem;
  printedQuantity: number;
  partialPercent: number;
};

function ProgressForm({
  item,
  save,
  busy,
}: {
  item: OrderItem;
  save: (update: Update) => void;
  busy: boolean;
}) {
  const batch = item.quantity > 1;
  const [units, setUnits] = useState(String(batch ? item.printedQuantity : 0));
  const [percent, setPercent] = useState(
    String(item.printed && !batch ? 100 : item.partialPercent || ""),
  );
  const count = Number(units);
  const part = count === item.quantity ? 0 : Number(percent);
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        save({ item, printedQuantity: count, partialPercent: part });
      }}
    >
      {batch && (
        <Field
          label="Units fully printed"
          hint={
            "Out of " +
            item.quantity +
            " ordered. Enter the total finished so far."
          }
        >
          <Input
            type="number"
            min="0"
            max={item.quantity}
            required
            step="1"
            inputMode="numeric"
            value={units}
            onChange={(e) => setUnits(e.target.value)}
          />
        </Field>
      )}
      {count < item.quantity && (
        <Field
          label={batch ? "Progress on next unit (%)" : "Printed (%)"}
          hint={
            batch
              ? "Optional. Leave blank if the next piece hasn’t started."
              : "Enter 0 to reset or 100 to finish."
          }
        >
          <Input
            type="number"
            min="0"
            max="100"
            required={!batch}
            step="1"
            inputMode="numeric"
            placeholder="0"
            value={percent}
            onChange={(e) => setPercent(e.target.value)}
          />
        </Field>
      )}
      <Button
        disabled={
          busy ||
          count * 100 + part ===
            item.printedQuantity * 100 + item.partialPercent
        }
      >
        {busy ? "Saving…" : "Save progress"}
      </Button>
    </form>
  );
}

export function PrintStep({ order: o }: { order: Order }) {
  const [editing, setEditing] = useState<OrderItem>();
  const action = useAction(
    ({ item, printedQuantity, partialPercent }: Update) =>
      send(
        `/admin/orders/${o.id}/items/${item.id}/print`,
        { version: o.version, printedQuantity, partialPercent },
        "PUT",
      ),
    () => setEditing(undefined),
  );
  const single = o.items.length === 1;
  function controls(item: OrderItem, i: number) {
    const done = item.printed;
    const label = done ? "Undo printing" : "Mark printed";
    const partial =
      item.partialPercent || item.printedQuantity
        ? "Edit progress"
        : "Mark partially printed";
    const suffix = single ? "" : " for item " + (i + 1);
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant={done ? "ghost" : "default"}
          className="px-3"
          aria-label={label + suffix}
          disabled={action.isPending}
          onClick={() =>
            action.mutate({
              item,
              printedQuantity: done ? 0 : item.quantity,
              partialPercent: 0,
            })
          }
        >
          {!done && <Printer size={17} />} {label}
        </Button>
        <Button
          variant="outline"
          className="px-3"
          aria-label={partial + suffix}
          disabled={action.isPending}
          onClick={() => {
            action.reset();
            setEditing(item);
          }}
        >
          {partial}
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-2 text-sm">
      {!single && (
        <p role="status" className="font-medium text-[#695e78]">
          {o.items.filter((i) => i.printed).length} of {o.items.length} items
          printed in full
        </p>
      )}
      <ol className="space-y-2">
        {o.items.map((item, i) => {
          const started = !!(item.printedQuantity || item.partialPercent);
          return (
            <li
              key={item.id}
              className={
                "grid gap-3 rounded-xl p-3 " +
                (item.printed ? "bg-[#e8f6f1]" : "bg-[#f7f5fc]")
              }
            >
              <div className="min-w-0">
                {!single && (
                  <p className="mb-1 text-xs font-semibold text-[#695e78]">
                    Item {i + 1}
                  </p>
                )}
                <strong>
                  {item.quantity} × {item.description}
                </strong>
                {item.personalisation && (
                  <p className="whitespace-pre-wrap text-[#695e78]">
                    {item.personalisation}
                  </p>
                )}
                {item.printed ? (
                  <p className="mt-1 flex items-center gap-1 font-semibold text-[#256b5b]">
                    <Check size={15} />
                    Printed
                  </p>
                ) : (
                  started && (
                    <div className="mt-2 text-xs font-semibold text-[#674da5]">
                      {item.quantity === 1
                        ? item.partialPercent + "% printed"
                        : item.printedQuantity +
                          " of " +
                          item.quantity +
                          " units printed" +
                          (item.partialPercent
                            ? " · Next unit " + item.partialPercent + "%"
                            : "")}
                      <progress
                        aria-label={"Printing progress for item " + (i + 1)}
                        className="mt-2 block h-2 w-full appearance-none overflow-hidden rounded-full border-0 bg-[#e4def1] [&::-moz-progress-bar]:bg-[#7450b8] [&::-webkit-progress-bar]:bg-[#e4def1] [&::-webkit-progress-value]:bg-[#7450b8]"
                        max={item.quantity * 100}
                        value={item.printedQuantity * 100 + item.partialPercent}
                      />
                    </div>
                  )
                )}
              </div>
              {controls(item, i)}
            </li>
          );
        })}
      </ol>
      {editing && (
        <Modal
          open
          title="Printing progress"
          description={editing.description}
          onOpenChange={(open) => {
            if (!open && !action.isPending) setEditing(undefined);
          }}
        >
          <ProgressForm
            item={editing}
            busy={action.isPending}
            save={(change) => action.mutate(change)}
          />
          {action.error && <ErrorState error={action.error} />}
        </Modal>
      )}
    </div>
  );
}
