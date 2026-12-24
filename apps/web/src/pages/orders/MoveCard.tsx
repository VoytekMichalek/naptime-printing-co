import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUp } from "lucide-react";
import {
  boardMoveBlock,
  handover,
  money,
  workStages,
  workStage,
  readyForHandover,
  statusLabel,
  stageLabel,
  vinyl,
  type OrderSummary,
} from "@naptime/shared";
import { today } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Calendar } from "../../components/ui/Calendar";
import { ErrorState, Field, Modal } from "../../components/ui/primitives";
import { Picker } from "../../components/ui/Picker";
import { stageChoice } from "./orderList";
import type { Drop } from "./useBoardDrag";

export type Move = {
  order: OrderSummary;
  destination: Drop;
  noDraftRequired?: boolean;
  fulfilmentDate?: string;
};

function impact(order: OrderSummary, stage: string) {
  if (stage === "Cancelled")
    return "Cancel this order and remove it from active work?";
  if (order.stage === handover)
    return "This will clear the recorded shipping or pickup date.";
  if (order.stage === "Cancelled")
    return "Reopen this order in Design and clear any earlier approval and production progress?";
  if (order.stage === "Approved" && stage === "Design")
    return "This clears approval and production progress for every item. Files stay available.";
  if (order.stage === "Approved")
    return "Confirm the full quantity has been printed.";
  if (stage === "Approved")
    return "This undoes printing for every item. Finished vinyl cutting stays recorded.";
  if (order.stage === vinyl)
    return "Undo vinyl cutting and keep printing complete?";
  if (stage === readyForHandover)
    return "Confirm vinyl cutting is complete for all required items.";
  return "Confirm this stage change for the order.";
}

export function MoveCard({
  move,
  cards,
  close,
  save,
  pending,
  error,
}: {
  move: Move;
  cards?: OrderSummary[];
  close: () => void;
  save: (move: Move) => void;
  pending: boolean;
  error: Error | null;
}) {
  const { order: o, destination } = move;
  const [stage, setStage] = useState(destination.stage);
  const [confirmed, setConfirmed] = useState(false);
  const [date, setDate] = useState(today);
  const same = stage === workStage(o);
  const blocked = boardMoveBlock(o, stage);
  const approval = o.stage === "Design" && stage === "Approved";
  const index = cards?.findIndex((card) => card.id === o.id) ?? -1;
  const openFromGrip = destination.stage === workStage(o);
  return (
    <Modal
      title={"Move " + o.reference}
      description={o.customer.name + " · " + statusLabel(o)}
      open
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <div className="space-y-4 text-sm">
        {openFromGrip && (
          <Field label="Stage">
            <Picker
              value={stage}
              choices={workStages.map(stageChoice)}
              onPick={setStage}
              disabled={pending}
            />
          </Field>
        )}
        {same && !cards ? (
          <p>
            Choose a different stage above. To reorder cards within this stage,
            select Manual priority on the board.
          </p>
        ) : same && cards ? (
          <div className="grid grid-cols-2 gap-2">
            {[-1, 1].map((direction) => {
              const anchor = cards[index + direction];
              const up = direction < 0;
              const Icon = up ? ArrowUp : ArrowDown;
              return (
                <Button
                  key={direction}
                  variant="outline"
                  disabled={!anchor || pending}
                  onClick={() =>
                    save({
                      order: o,
                      destination: {
                        stage,
                        anchorId: anchor!.id,
                        placement: up ? "before" : "after",
                      },
                    })
                  }
                >
                  <Icon size={16} /> {up ? "Move up" : "Move down"}
                </Button>
              );
            })}
          </div>
        ) : blocked ? (
          <p>{blocked}</p>
        ) : (
          <>
            <p className="rounded-xl bg-[#f5f1fc] p-3 font-semibold">
              {statusLabel(o)} → {stageLabel(stage)}
            </p>
            {approval ? (
              <label className="flex min-h-11 items-center gap-2">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                />
                No design draft required
              </label>
            ) : stage === handover ? (
              <Field
                label={
                  o.fulfilment === "pickup" ? "Pickup date" : "Shipping date"
                }
              >
                <Calendar required value={date} onPick={setDate} />
              </Field>
            ) : (
              <p>{impact(o, stage)}</p>
            )}
            {stage === handover && o.balanceCents > 0 && (
              <p>
                {money(o.balanceCents)} owing. This order will stay in Orders
                under Awaiting payment until paid in full.
              </p>
            )}
            <Button
              disabled={pending || (approval && !confirmed)}
              variant={stage === "Cancelled" ? "destructive" : "default"}
              onClick={() =>
                save({
                  order: o,
                  destination: openFromGrip
                    ? { stage, placement: "after" }
                    : destination,
                  noDraftRequired: approval && confirmed,
                  fulfilmentDate: stage === handover ? date : undefined,
                })
              }
            >
              Confirm move
            </Button>
          </>
        )}
        {error && <ErrorState error={error} />}
        <div className="flex items-center justify-between gap-2">
          <Link className="font-semibold text-[#684ba7]" to={"/orders/" + o.id}>
            Open order →
          </Link>
          <Button variant="ghost" onClick={close} disabled={pending}>
            Cancel
          </Button>
        </div>
      </div>
    </Modal>
  );
}
