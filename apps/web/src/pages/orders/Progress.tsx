import { progressState } from "./progressState";
import { useState } from "react";
import {
  Check,
  CheckCheck,
  ChevronDown,
  PackageCheck,
  PenTool,
  Printer,
  Scissors,
  Truck,
} from "lucide-react";
import {
  handover,
  money,
  stageLabel,
  statusLabel,
  vinyl,
  type Order,
} from "@naptime/shared";
import { send, today, useAction } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Field, Modal, ErrorState } from "../../components/ui/primitives";
import { Calendar } from "../../components/ui/Calendar";
import { Picker } from "../../components/ui/Picker";
import { OrderStage } from "./OrderRow";

export function Progress({
  order,
  onJump,
}: {
  order: Order;
  onJump: (id: string) => void;
}) {
  const { milestones, state } = progressState(order);
  const icons = [
    PenTool,
    CheckCheck,
    Printer,
    ...(milestones.includes(vinyl) ? [Scissors] : []),
    order.fulfilment === "postage" ? Truck : PackageCheck,
  ];
  return (
    <nav
      className="milestones"
      data-count={milestones.length}
      aria-label="Order progress"
    >
      {milestones.map((stage, i) => {
        const Icon = icons[i]!;
        const status = state(i);
        return (
          <button
            key={stage}
            type="button"
            onClick={() => onJump("step-" + (i + 1))}
            aria-current={status === "current" ? "step" : undefined}
            aria-description={
              status === "done"
                ? "Complete"
                : status === "current"
                  ? "Current step"
                  : "Upcoming"
            }
            data-state={status}
          >
            <span>
              {status === "done" ? (
                <Check size={17} strokeWidth={2.5} />
              ) : (
                <Icon size={17} />
              )}
            </span>
            <strong>
              {stage === handover ? (
                <>
                  Shipped /<wbr /> Picked Up
                </>
              ) : (
                stage
              )}
            </strong>
          </button>
        );
      })}
    </nav>
  );
}
function useStage(o: Order, done?: () => void) {
  return useAction(
    (data: {
      stage: string;
      fulfilmentDate?: string;
      noDraftRequired?: boolean;
      undoVinyl?: boolean;
    }) =>
      send("/admin/orders/" + o.id + "/stage", { ...data, version: o.version }),
    done,
  );
}
export function StageMenu({ order: o }: { order: Order }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const action = useStage(o, () => setOpen(false));
  const previous: Record<string, string> = {
    Design: "Enquiry",
    Approved: "Design",
    Printed: "Approved",
    [vinyl]: "Printed",
    [handover]: o.items.some((i) => i.requiresVinyl) ? vinyl : "Printed",
    Cancelled: "Design",
  };
  const back = previous[o.stage];
  return (
    <>
      <button
        type="button"
        className="inline-flex min-h-11 items-center gap-1"
        aria-label={
          "Change status, currently " +
          (o.stage === "Approved" && o.vinylCut
            ? "Vinyl cut, print pending"
            : statusLabel(o))
        }
        onClick={() => {
          setValue("");
          action.reset();
          setOpen(true);
        }}
      >
        <OrderStage order={o} />
        <ChevronDown size={16} />
      </button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Change status"
        description="Use the steps on Overview to move forward. You can correct an earlier step here."
      >
        <div className="space-y-4">
          <Field label="Change order status">
            <Picker
              value={value}
              onPick={setValue}
              choices={[
                ...(o.stage === "Approved" && o.vinylCut
                  ? [["undoCut", "Undo vinyl cutting"] as const]
                  : []),
                ...(o.stage === vinyl
                  ? [["Approved", "Undo printing, keep vinyl cut"] as const]
                  : []),
                ...(back
                  ? [
                      [
                        back,
                        o.stage === handover
                          ? "Return to Ready"
                          : o.stage === vinyl
                            ? "Undo vinyl cutting, keep printed"
                            : (o.stage === "Cancelled"
                                ? "Reopen in "
                                : "Return to ") + stageLabel(back),
                      ] as const,
                    ]
                  : []),
                ...(o.stage !== "Cancelled"
                  ? [["Cancelled", "Cancel order"] as const]
                  : []),
              ]}
            />
          </Field>
          {value === "Design" && o.approvedAt && (
            <p className="text-sm">
              This clears approval and production progress. Previous files stay
              available.
            </p>
          )}
          {value === "Approved" && o.items.length > 1 && (
            <p className="text-sm">
              This clears printing for every item. To undo just one, use
              Printing on Overview.
            </p>
          )}
          {o.stage === handover && value === back && (
            <p className="text-sm">This clears the handover date.</p>
          )}
          {action.error && <ErrorState error={action.error} />}
          <Button
            className="w-full"
            disabled={!value || action.isPending}
            onClick={() =>
              action.mutate(
                value === "undoCut"
                  ? { stage: "Approved", undoVinyl: true }
                  : { stage: value },
              )
            }
          >
            Confirm change
          </Button>
        </div>
      </Modal>
    </>
  );
}
export function StartDesign({ order: o }: { order: Order }) {
  const action = useStage(o);
  return (
    <Button
      disabled={action.isPending}
      className="mt-2 w-full sm:w-auto"
      onClick={() => action.mutate({ stage: "Design" })}
    >
      <PenTool size={17} />
      Start design
    </Button>
  );
}
export function NoDraft({ order: o }: { order: Order }) {
  const [checked, setChecked] = useState(false);
  const action = useStage(o);
  return (
    <div>
      <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-[#695e78]">
        <input
          type="checkbox"
          className="size-5 accent-[#7553b7]"
          checked={checked}
          onChange={(e) => setChecked(e.target.checked)}
        />
        No design draft required
      </label>
      {checked && (
        <Button
          disabled={action.isPending}
          onClick={() =>
            action.mutate({ stage: "Approved", noDraftRequired: true })
          }
        >
          Mark approved
        </Button>
      )}
    </div>
  );
}
export function HandoverStep({ order: o }: { order: Order }) {
  const [date, setDate] = useState(today);
  const action = useStage(o);
  const pickup = o.fulfilment === "pickup";
  return (
    <div className="mt-3 grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
      {o.balanceCents > 0 && (
        <p className="col-span-full text-sm text-amber-900">
          {money(o.balanceCents)} owing. After {pickup ? "pickup" : "shipping"},
          this order will stay in Orders under Awaiting payment.
        </p>
      )}
      <Field label={pickup ? "Pickup date" : "Shipping date"}>
        <Calendar value={date} required onPick={setDate} />
      </Field>
      <Button
        disabled={action.isPending}
        onClick={() => action.mutate({ stage: handover, fulfilmentDate: date })}
      >
        {pickup ? <PackageCheck size={18} /> : <Truck size={18} />}
        {pickup ? "Mark picked up" : "Mark shipped"}
      </Button>
    </div>
  );
}

export function VinylStep({
  order,
  ready,
  done,
}: {
  order: Order;
  ready: boolean;
  done: boolean;
}) {
  const action = useStage(order);
  return (
    <div className="space-y-3">
      <ul className="space-y-2 text-sm">
        {order.items
          .filter((item) => item.requiresVinyl)
          .map((item) => (
            <li className="rounded-xl bg-[#fff2e9] px-3 py-2" key={item.id}>
              <strong>
                {item.quantity} × {item.description}
              </strong>
              {item.personalisation && (
                <p className="mt-1 whitespace-pre-wrap">
                  {item.personalisation}
                </p>
              )}
            </li>
          ))}
      </ul>
      {ready && order.stage === "Approved" && (
        <p className="text-sm text-[#695e78]">Print and cut in either order.</p>
      )}
      {ready && (
        <Button
          className="w-full sm:w-auto"
          disabled={action.isPending}
          onClick={() => action.mutate({ stage: vinyl })}
        >
          <Scissors size={18} />
          Mark vinyl cut
        </Button>
      )}
      {!ready && !done && (
        <p className="text-sm text-[#746a81]">
          Confirm approval before cutting vinyl.
        </p>
      )}
    </div>
  );
}
