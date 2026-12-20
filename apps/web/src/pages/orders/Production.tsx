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
  const [extra, setExtra] = useState(o.additionalApprovedAssetIds);
  const [date, setDate] = useState(o.approvedAt ?? today());
  const [note, setNote] = useState(o.approvalNote);
  const [editing, setEditing] = useState(false);
  const approve = useAction(
    () =>
      send("/admin/orders/" + o.id + "/approval", {
        version: o.version,
        assetId: asset,
        additionalAssetIds: extra,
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
            onClick={() => {
              setAsset(o.approvedAssetId ?? "");
              setExtra(o.additionalApprovedAssetIds);
              setDate(o.approvedAt ?? today());
              setNote(o.approvalNote);
              setEditing(!editing);
            }}
          >
            {editing ? "Cancel" : "Edit approval"}
          </Button>
        </div>
      )}
      {drafts.length > 0 && (!o.approvedAssetId || editing) && (
        <form
          data-swipe-blocked={editing || Boolean(asset || note)}
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            approve.mutate();
          }}
        >
          <p className="text-sm text-[#6a627d]">
            {editing
              ? "Update the approval details or selected designs."
              : "Or record approval for saved drafts."}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Approved draft">
              <Picker
                value={asset}
                onPick={(id) => {
                  setAsset(id);
                  setExtra(extra.filter((x) => x !== id));
                }}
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
          {asset && drafts.length > 1 && (
            <fieldset className="min-w-0">
              <legend className="text-sm font-semibold">Also approved</legend>
              {drafts
                .filter((a) => a.id !== asset)
                .map((a) => (
                  <label
                    key={a.id}
                    className="flex min-h-12 cursor-pointer items-center gap-2 py-1 text-sm"
                  >
                    <input
                      className="size-5 shrink-0 accent-[#7553b7]"
                      type="checkbox"
                      checked={extra.includes(a.id)}
                      onChange={(e) =>
                        setExtra(
                          e.target.checked
                            ? [...extra, a.id]
                            : extra.filter((id) => id !== a.id),
                        )
                      }
                    />
                    <img
                      loading="lazy"
                      className="size-10 rounded-lg object-cover"
                      alt=""
                      src={"/api/admin/media/" + a.id}
                    />
                    <span>
                      {a.originalName} · v{a.version}
                    </span>
                  </label>
                ))}
            </fieldset>
          )}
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
