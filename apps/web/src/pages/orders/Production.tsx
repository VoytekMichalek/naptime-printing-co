import { NoDraft } from "./Progress";
import { dateLabel } from "../../lib/dates";
import { useState } from "react";
import { type Order } from "@naptime/shared";
import { send, useAction, today } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Field, Input } from "../../components/ui/primitives";
import { Calendar } from "../../components/ui/Calendar";
import { Picker } from "../../components/ui/Picker";
import { OrderPhotos } from "./OrderPhotos";

export function Design({ order: o }: { order: Order }) {
  const [asset, setAsset] = useState(o.approvedAssetId ?? "");
  const [date, setDate] = useState(o.approvedAt ?? today());
  const [note, setNote] = useState(o.approvalNote);
  const [editing, setEditing] = useState(false);
  const approve = useAction(
    () =>
      send("/admin/orders/" + o.id + "/approval", {
        version: o.version,
        assetId: asset,
        approvedAt: date,
        note: note.trim() || "Customer approval confirmed",
      }),
    () => setEditing(false),
  );
  const drafts = o.assets.filter(
    (a) =>
      a.category === "draft" &&
      !o.assets.some((x) => x.groupId === a.groupId && x.version > a.version),
  );
  return (
    <div className="space-y-3">
      {o.stage === "Design" || drafts.length || o.approvedAssetId ? (
        <OrderPhotos category="draft" order={o} />
      ) : (
        <p className="text-sm">
          No design draft required
          {o.approvedAt ? " · " + dateLabel(o.approvedAt) : ""}
        </p>
      )}
      {o.stage === "Design" && !drafts.length && <NoDraft order={o} />}
      {o.approvedAssetId && (
        <div className="flex flex-wrap items-center justify-between gap-1 text-sm text-[#665a76]">
          <p className="whitespace-pre-wrap">{o.approvalNote}</p>
          <Button
            variant="ghost"
            className="px-0 text-[#724fae]"
            onClick={() => setEditing(!editing)}
          >
            {editing ? "Cancel" : "Edit approval"}
          </Button>
        </div>
      )}
      {drafts.length > 0 && (!o.approvedAssetId || editing) && (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            approve.mutate();
          }}
        >
          <p className="text-sm text-[#6a627d]">
            Or record approval for a saved draft.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Approved draft">
              <Picker
                value={asset}
                onPick={setAsset}
                placeholder="Choose a draft version"
                choices={drafts.map(
                  (a) => [a.id, a.originalName + " · v" + a.version] as const,
                )}
              />
            </Field>
            <Field label="Approval date">
              <Calendar required value={date} onPick={setDate} />
            </Field>
          </div>
          <Field label="Approval note / conversation reference">
            <Input
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Approved in Instagram chat"
            />
          </Field>
          <Button variant="outline" disabled={approve.isPending || !asset}>
            Record approval
          </Button>
        </form>
      )}
    </div>
  );
}
