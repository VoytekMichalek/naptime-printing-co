import { useState } from "react";
import { Check, X } from "lucide-react";
import { Preview } from "./PhotoPreview";
import { BatchChoice, itemChoices } from "./PhotoLinks";
import type { Order } from "@naptime/shared";
import { today } from "../../lib/api";
import { Calendar } from "../../components/ui/Calendar";
import { Picker } from "../../components/ui/Picker";
import { Button } from "../../components/ui/button";
import {
  ErrorState,
  Field,
  Input,
  Modal,
} from "../../components/ui/primitives";

export function ApprovalPhotos({
  order,
  files,
  append,
  pending,
  error,
  save,
  close,
}: {
  order: Order;
  files: File[];
  append: boolean;
  pending: boolean;
  error: Error | null;
  save: (body: FormData) => void;
  close: () => void;
}) {
  const replacing = !!order.approvedAssetId && !append;
  const [date, setDate] = useState((append && order.approvedAt) || today());
  const [note, setNote] = useState(append ? order.approvalNote : "");
  const [photos, setPhotos] = useState(() =>
    files.map((file, index) => ({
      file,
      index,
      item: order.items.length > 1 ? "" : "order",
    })),
  );
  const needsItem = photos.some((p) => !p.item);
  const tooLarge = photos.find((p) => p.file.size > 20 * 1024 * 1024);
  const limit = photos.length > 10;
  return (
    <Modal
      title={
        replacing
          ? "Replace approved draft"
          : append
            ? "Add approved photos"
            : "Save approved draft"
      }
      description={
        (replacing
          ? "This replaces all approved photos. Earlier versions stay in Files."
          : append
            ? "These photos will join the existing approved designs."
            : "Check the photos and confirm customer approval.") +
        (order.stage === "Printed" || order.vinylCut || order.fulfilmentDate
          ? " Changing the designs resets production and handover."
          : "")
      }
      open
      onOpenChange={(v) => {
        if (!v && !pending) close();
      }}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (needsItem || pending) return;
          const body = new FormData();
          body.append("mode", append ? "append" : "replace");
          body.append("confirmed", "yes");
          body.append("approvedAt", date);
          body.append("approvalNote", note);
          for (const { file, item } of photos) {
            body.append("file", file);
            body.append("itemIds[]", item);
          }
          save(body);
        }}
      >
        <BatchChoice
          order={order}
          selections={photos.map((p) => p.item)}
          pending={pending}
          assign={(item) => setPhotos(photos.map((p) => ({ ...p, item })))}
        />
        <div className="grid gap-3 [overflow-wrap:anywhere]">
          {photos.map(({ file, index, item }, i) => (
            <div
              className={
                "min-w-0 rounded-2xl border border-[#e8e1f5] p-2.5 " +
                (photos.length > 1
                  ? "grid grid-cols-[clamp(64px,21vw,104px)_minmax(0,1fr)] items-center gap-x-3"
                  : "space-y-2")
              }
              key={index}
            >
              <Preview file={file} compact={photos.length > 1} />
              <div className="flex min-w-0 items-center gap-1 text-xs text-[#6b607e]">
                <span className="min-w-0 flex-1 truncate">{file.name}</span>
                {photos.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="w-11 shrink-0 p-0"
                    aria-label={"Remove " + file.name}
                    disabled={pending}
                    onClick={() =>
                      setPhotos(photos.filter((p) => p.index !== index))
                    }
                  >
                    <X size={16} />
                  </Button>
                )}
              </div>
              {order.items.length > 1 && (
                <Field label={"Photo " + (i + 1) + " for"}>
                  <Picker
                    value={item}
                    placeholder="Choose an item…"
                    disabled={pending}
                    choices={itemChoices(order)}
                    onPick={(value) =>
                      setPhotos(
                        photos.map((p) =>
                          p.index === index ? { ...p, item: value } : p,
                        ),
                      )
                    }
                  />
                </Field>
              )}
            </div>
          ))}
        </div>
        <Field label="Approval date">
          <Calendar required value={date} onPick={setDate} />
        </Field>
        <Field label="Approval note (optional)">
          <Input
            placeholder="e.g. Confirmed on Instagram"
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
        {limit && (
          <p role="alert">
            Save up to 10 photos at once. You can add more afterwards.
          </p>
        )}
        {tooLarge && (
          <p role="alert" className="[overflow-wrap:anywhere]">
            {tooLarge.file.name} exceeds 20 MB.
          </p>
        )}
        {error && <ErrorState error={error} />}
        <Button
          className="w-full"
          disabled={pending || needsItem || !!tooLarge || limit}
        >
          <Check size={18} />
          {pending
            ? "Saving…"
            : photos.length === 1
              ? "Save approved draft"
              : "Save " + photos.length + " approved photos"}
        </Button>
      </form>
    </Modal>
  );
}
