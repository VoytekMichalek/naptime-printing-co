import { Picker } from "../../components/ui/Picker";
import { useEffect, useState, useRef } from "react";
import { useMutation, useIsMutating } from "@tanstack/react-query";
import {
  BadgeCheck,
  Camera,
  Download,
  ImagePlus,
  Plus,
  Check,
} from "lucide-react";
import {
  type Asset,
  type Order,
  type approvedUploadSchema,
} from "@naptime/shared";
import type { z } from "zod";
import { api, today } from "../../lib/api";
import { Calendar } from "../../components/ui/Calendar";
import { Button } from "../../components/ui/button";
import {
  ErrorState,
  Modal,
  Field,
  Input,
} from "../../components/ui/primitives";
import { refresh } from "./OrderExtras";
import { dateLabel, timestamp } from "../../lib/dates";

type Upload = {
  category: "reference" | "draft" | "finished";
  files: File[];
  approval?: z.output<typeof approvedUploadSchema>;
};
const accept = "image/jpeg,image/png,image/webp";
function Approval({
  file,
  replace,
  pending,
  error,
  save,
  close,
}: {
  file: File;
  replace: boolean;
  pending: boolean;
  error: Error | null;
  save: (data: Upload) => void;
  close: () => void;
}) {
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [src, setSrc] = useState("");
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    <Modal
      title={replace ? "Replace approved draft" : "Save approved draft"}
      description={
        replace
          ? "This version becomes the approved design. Printing and handover will need confirming again. Earlier drafts stay in Files."
          : "Save this version once the customer has approved it."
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
          save({
            category: "draft",
            files: [file],
            approval: {
              confirmed: "yes",
              approvedAt: date,
              approvalNote: note,
            },
          });
        }}
      >
        {src && (
          <img
            src={src}
            alt={file.name}
            className="h-[min(28dvh,260px)] w-full rounded-xl bg-[#f6f3fc] object-contain"
          />
        )}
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
        {error && <ErrorState error={error} />}
        <Button disabled={pending}>
          <Check size={18} />
          {pending ? "Saving…" : "Save approved draft"}
        </Button>
      </form>
    </Modal>
  );
}

export function OrderPhotos({
  order,
  category,
}: {
  order: Order;
  category: Upload["category"];
}) {
  const [item, setItem] = useState("");
  const [draft, setDraft] = useState<File | null>(null);
  const [active, setActive] = useState<Asset | null>(null);
  const [progress, setProgress] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const mutationKey = ["photos", order.id];
  const busy = useIsMutating({ mutationKey }) > 0;
  const photos = order.assets.filter((a) => a.contentType.startsWith("image/"));
  const approved = photos.find((a) => a.id === order.approvedAssetId);
  const group = photos.filter(
    (a) =>
      a.category === category &&
      (category !== "draft" ||
        (approved
          ? a.id === approved.id
          : !photos.some(
              (x) => x.groupId === a.groupId && x.version > a.version,
            ))),
  );

  const upload = useMutation({
    mutationKey,
    mutationFn: async ({ files, category, approval }: Upload) => {
      let version = order.version;
      for (const [index, file] of files.entries()) {
        setProgress(`Saving photo ${index + 1} of ${files.length}…`);
        const body = new FormData();
        body.append("file", file);
        if (approval)
          for (const [key, value] of Object.entries(approval))
            body.append(key, value);
        const query = new URLSearchParams({
          category,
          version: String(version),
        });
        if (category === "finished" && item) query.set("itemId", item);
        if (approval && approved && !approved.orderItemId)
          query.set("previousId", approved.id);
        try {
          if (file.size > 20 * 1024 * 1024)
            throw new Error("Choose a photo under 20 MB.");
          const r = await api<{ orderVersion: number }>(
            `/admin/orders/${order.id}/files?${query}`,
            { method: "POST", body },
          );
          version = r.orderVersion;
        } catch (err) {
          const batch =
            files.length > 1
              ? ` ${index} of ${files.length} saved. Check the gallery before selecting the remaining photos.`
              : "";
          throw new Error(`${file.name} — ${(err as Error).message}${batch}`);
        }
      }
    },
    onSuccess: () => setDraft(null),
    onSettled: () => refresh(order),
  });
  const download = useMutation({
    mutationFn: async (id: string) => {
      const r = await api<{ url: string }>("/admin/files/" + id + "/download");
      location.assign(r.url);
    },
  });
  function preview(a: Asset) {
    download.reset();
    setActive(a);
  }
  const isDraft = category === "draft";
  const reference = category === "reference";
  const Icon = isDraft ? BadgeCheck : Camera;
  const title = reference
    ? "Add photos"
    : isDraft
      ? approved
        ? "Replace approved draft"
        : "Upload approved draft"
      : "Add post-print photos";
  const subtitle = isDraft
    ? approved && order.approvedAt
      ? "Approved " + dateLabel(order.approvedAt)
      : "Choose a customer-approved design"
    : "Optional · Choose one or more";
  return (
    <div>
      <input
        type="file"
        ref={input}
        hidden
        multiple={!isDraft}
        accept={accept}
        aria-label={reference ? "Choose photos" : title}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (!files[0]) return;
          upload.reset();
          if (isDraft) setDraft(files[0]);
          else upload.mutate({ files, category });
        }}
      />
      {category === "finished" && order.items.length > 1 && (
        <div className="mb-3">
          <Field label="Photos for">
            <Picker
              value={item}
              onPick={setItem}
              choices={[
                ["", "Whole order"],
                ...order.items.map((i) => [i.id, i.description] as const),
              ]}
            />
          </Field>
        </div>
      )}
      {reference ? (
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#6a617a]">
            Reference photos {group.length > 0 && "(" + group.length + ")"}
          </h3>
          <Button
            type="button"
            variant="ghost"
            className="shrink-0 px-1.5 text-[#734ea8]"
            onClick={() => input.current?.click()}
            disabled={busy}
          >
            <ImagePlus size={17} />
            Add photos
          </Button>
        </div>
      ) : (
        <button
          type="button"
          aria-label={title}
          disabled={busy}
          className={
            "flex w-full items-center gap-3 rounded-2xl p-3 text-left transition-colors disabled:opacity-60 " +
            (isDraft
              ? "bg-[#f2edff] text-[#6645a3] hover:bg-[#eae2fd]"
              : "bg-[#e8f6f1] text-[#256b5b] hover:bg-[#dcf2e9]")
          }
          onClick={() => input.current?.click()}
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/80">
            <Icon size={22} />
          </span>
          <span className="min-w-0 flex-1">
            <strong className="block text-sm">{title}</strong>
            <span className="mt-0.5 block text-xs">{subtitle}</span>
          </span>
          <Plus className="shrink-0" size={18} />
        </button>
      )}
      {upload.isPending && (
        <p role="status" className="mb-3 text-sm">
          {progress}
        </p>
      )}
      {!draft && upload.error && <ErrorState error={upload.error} />}
      <div className="mt-3 grid grid-cols-3 gap-2.5 empty:hidden sm:grid-cols-5">
        {group.map((a) => (
          <button
            key={a.id}
            className="relative aspect-square overflow-hidden rounded-xl bg-[#f3eff8]"
            onClick={() => preview(a)}
          >
            <img
              loading="lazy"
              src={"/api/admin/media/" + a.id}
              alt={a.originalName}
              className="size-full object-cover transition-transform hover:scale-105"
            />
            {(a.category === "finished" || a.category === "draft") && (
              <span className="absolute inset-x-0 bottom-0 bg-[#30234b]/80 py-1 text-[11px] font-semibold text-white">
                {a.id === approved?.id
                  ? "Approved"
                  : a.category === "draft"
                    ? "Draft"
                    : "Printed"}
              </span>
            )}
          </button>
        ))}
      </div>
      {draft && (
        <Approval
          file={draft}
          replace={!!approved}
          pending={upload.isPending}
          error={upload.error}
          save={(v) => upload.mutate(v)}
          close={() => {
            setDraft(null);
            upload.reset();
          }}
        />
      )}
      <Modal
        title={active?.originalName ?? "Photo"}
        description={active ? timestamp(active.createdAt) : ""}
        open={!!active}
        onOpenChange={(v) => {
          if (!v) setActive(null);
        }}
      >
        {active && (
          <>
            <img
              className="max-h-[56dvh] w-full rounded-xl object-contain"
              src={"/api/admin/media/" + active.id}
              alt={active.originalName}
            />
            <Button
              className="mt-4 w-full"
              disabled={download.isPending}
              onClick={() => download.mutate(active.id)}
            >
              <Download size={16} />
              Download original
            </Button>
            {download.error && <ErrorState error={download.error} />}
          </>
        )}
      </Modal>
    </div>
  );
}
