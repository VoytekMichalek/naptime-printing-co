import { useState } from "react";
import { Images, ZoomIn } from "lucide-react";
import type { Asset, Order } from "@naptime/shared";
import { Button } from "../../components/ui/button";
import { Picker } from "../../components/ui/Picker";
import { Modal, Field, ErrorState } from "../../components/ui/primitives";
import { send, useAction } from "../../lib/api";
import { Preview } from "./PhotoPreview";

export function itemChoices(order: Order) {
  return [
    ["order", "Whole order"] as const,
    ...order.items.map((item, index) => {
      const product = item.product?.name;
      const extra =
        product && product !== item.description ? " · " + product : "";
      return [item.id, `${index + 1} · ${item.description}${extra}`] as const;
    }),
  ];
}

export function BatchChoice({
  order,
  selections,
  pending,
  assign,
}: {
  order: Order;
  selections: string[];
  pending: boolean;
  assign: (value: string) => void;
}) {
  if (order.items.length < 2 || selections.length < 2) return null;
  const common = selections.every((value) => value === selections[0])
    ? selections[0]!
    : "";
  return (
    <Field label="Set all photos to">
      <Picker
        value={common}
        placeholder="Choose an item for all…"
        choices={itemChoices(order)}
        disabled={pending}
        onPick={assign}
      />
    </Field>
  );
}

const categories: Record<string, string> = {
  finished: "Finished photo",
  draft: "Design draft",
  reference: "Reference",
};
function latestPhotos(order: Order) {
  const groups = new Map<string, Asset>();
  for (const a of order.assets) {
    if (!categories[a.category] || !a.contentType.startsWith("image/"))
      continue;
    if ((groups.get(a.groupId)?.version ?? 0) < a.version)
      groups.set(a.groupId, a);
  }
  return [...groups.values()].sort(
    (a, b) =>
      Number(b.category === "finished") - Number(a.category === "finished"),
  );
}

export function OrganisePhotos({ order }: { order: Order }) {
  const [editing, setEditing] = useState<Order | null>(null);
  if (order.items.length < 2 || !latestPhotos(order).length) return null;
  return (
    <>
      <Button variant="outline" onClick={() => setEditing(order)}>
        <Images size={16} /> Organise photos
      </Button>
      {editing && (
        <PhotoEditor order={editing} close={() => setEditing(null)} />
      )}
    </>
  );
}

export type PhotoUpload = { file: File; itemId: string };
type Batch = {
  files: File[];
  upload: (batch: PhotoUpload[]) => void;
  pending: boolean;
  progress: string;
  finished: boolean;
};
export function PhotoEditor({
  order,
  close,
  batch,
}: {
  order: Order;
  close: () => void;
  batch?: Batch;
}) {
  const [zoom, setZoom] = useState<Asset>();
  const [photos] = useState(() => (batch ? [] : latestPhotos(order)));
  const [selections, setSelections] = useState(() =>
    batch
      ? batch.files.map(() => "")
      : photos.map((a) => a.orderItemId ?? "order"),
  );
  const choices = itemChoices(order);
  const links = photos.flatMap((photo, i) => {
    const target = selections[i]!;
    const orderItemId = target === "order" ? null : target;
    return photo.orderItemId === orderItemId
      ? []
      : [{ assetId: photo.id, orderItemId }];
  });
  const save = useAction(
    () =>
      send(
        "/admin/orders/" + order.id + "/photo-links",
        { version: order.version, links },
        "PUT",
      ),
    close,
  );
  const pending = batch?.pending ?? save.isPending;
  const ready = batch ? selections.every(Boolean) : links.length > 0;
  return (
    <Modal
      title={
        batch
          ? batch.finished
            ? "Add finished photos"
            : "Add reference photos"
          : "Organise photos"
      }
      description={
        "Choose the item in each photo. Whole order shares a finished photo across all linked products." +
        (batch
          ? ""
          : " Earlier versions move together. Approvals and order progress stay the same.")
      }
      open
      onOpenChange={(open) => {
        if (!open && !pending) close();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (pending || !ready) return;
          if (batch)
            batch.upload(
              batch.files.map((file, i) => ({ file, itemId: selections[i]! })),
            );
          else save.mutate();
        }}
      >
        <BatchChoice
          order={order}
          selections={selections}
          pending={pending}
          assign={(value) => setSelections(selections.map(() => value))}
        />
        <div className="divide-y divide-[#ede7f5]">
          {selections.map((value, i) => {
            const photo = photos[i];
            const file = batch?.files[i];
            return (
              <div
                key={i}
                className="grid grid-cols-[clamp(62px,21vw,104px)_minmax(0,1fr)] items-center gap-x-3 py-3"
              >
                {file ? (
                  <Preview file={file} compact />
                ) : (
                  photo && (
                    <button
                      type="button"
                      className="relative row-span-2 rounded-xl bg-[#f6f3fc]"
                      onClick={() => setZoom(photo)}
                    >
                      <img
                        loading="lazy"
                        src={"/api/admin/media/" + photo.id}
                        alt={photo.originalName}
                        className="aspect-square w-full rounded-xl object-contain"
                      />
                      <ZoomIn
                        size={20}
                        className="absolute bottom-0 right-0 rounded bg-white/90 p-0.5"
                      />
                    </button>
                  )
                )}
                <p className="truncate text-xs text-[#746980]">
                  {photo
                    ? categories[photo.category] +
                      " · " +
                      photo.originalName +
                      " · v" +
                      photo.version
                    : file?.name}
                </p>
                <Field label={"Photo " + (i + 1) + " for"}>
                  <Picker
                    choices={choices}
                    value={value}
                    disabled={pending}
                    placeholder="Choose an item…"
                    className="text-left [&>span]:whitespace-normal [overflow-wrap:anywhere]"
                    onPick={(v) =>
                      setSelections(selections.map((s, j) => (i === j ? v : s)))
                    }
                  />
                </Field>
              </div>
            );
          })}
        </div>
        {save.error && <ErrorState error={save.error} />}
        <Button
          className="sticky bottom-0 mt-3 w-full"
          disabled={pending || !ready}
        >
          {pending
            ? batch?.progress || "Saving…"
            : batch
              ? "Save photos"
              : "Save photo links"}
        </Button>
      </form>
      {zoom && (
        <Modal
          open
          title="Photo preview"
          description={zoom.originalName}
          onOpenChange={() => setZoom(undefined)}
        >
          <img
            className="max-h-[64dvh] w-full rounded-xl object-contain"
            alt={zoom.originalName}
            src={"/api/admin/media/" + zoom.id}
          />
        </Modal>
      )}
    </Modal>
  );
}
