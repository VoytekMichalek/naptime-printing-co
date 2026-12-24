import { PhotoEditor, type PhotoUpload } from "./PhotoLinks";
import { useState, useRef } from "react";
import { useMutation, useIsMutating } from "@tanstack/react-query";
import {
  Check,
  BadgeCheck,
  Camera,
  Download,
  ImagePlus,
  Plus,
} from "lucide-react";
import { type Asset, type Order, approvedIds } from "@naptime/shared";
import { ApprovalPhotos } from "./ApprovalPhotos";
import { api } from "../../lib/api";

import { Button } from "../../components/ui/button";
import { ErrorState, Modal } from "../../components/ui/primitives";
import { refresh } from "./OrderExtras";
import { dateLabel, timestamp } from "../../lib/dates";

type Category = "reference" | "draft" | "finished";
const accept = "image/jpeg,image/png,image/webp";
export function OrderPhotos({
  order,
  category,
}: {
  order: Order;
  category: Category;
}) {
  const [batch, setBatch] = useState<File[] | null>(null);
  const [draft, setDraft] = useState<File[] | null>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const [append, setAppend] = useState(false);
  const [active, setActive] = useState<Asset | null>(null);
  const [progress, setProgress] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const mutationKey = ["photos", order.id];
  const busy = useIsMutating({ mutationKey }) > 0;
  const photos = order.assets.filter((a) => a.contentType.startsWith("image/"));
  const ids = approvedIds(order);
  const approved = ids.length > 0;
  const group = photos.filter(
    (a) =>
      a.category === category &&
      (category !== "draft" ||
        (approved
          ? ids.includes(a.id)
          : !photos.some(
              (x) => x.groupId === a.groupId && x.version > a.version,
            ))),
  );

  const upload = useMutation({
    mutationKey,
    mutationFn: async (files: PhotoUpload[] | FormData) => {
      if (files instanceof FormData) {
        setProgress("Saving approved photos…");
        await api(
          `/admin/orders/${order.id}/approved-photos?version=${order.version}`,
          { method: "POST", body: files },
        );
        return;
      }
      let version = order.version;
      for (const [index, { file, itemId }] of files.entries()) {
        setProgress(`Saving photo ${index + 1} of ${files.length}…`);
        const body = new FormData();
        body.append("file", file);
        const query = new URLSearchParams({
          category,
          version: String(version),
        });
        if (itemId !== "order") query.set("itemId", itemId);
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
    onSettled: () => {
      setBatch(null);
      return refresh(order);
    },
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
        ? "Add approved photos"
        : "Upload approved draft"
      : "Add post-print photos";
  const subtitle = isDraft
    ? approved && order.approvedAt
      ? "Approved " + dateLabel(order.approvedAt)
      : "Choose one or more approved photos"
    : "Optional · Choose one or more";
  return (
    <div>
      <input
        type="file"
        ref={input}
        hidden
        multiple
        accept={accept}
        aria-label={reference ? "Choose photos" : title}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (!files[0]) return;
          upload.reset();
          if (isDraft) {
            setAppend(approved);
            setDraft(files);
          } else if (order.items.length > 1) setBatch(files);
          else upload.mutate(files.map((file) => ({ file, itemId: "order" })));
        }}
      />
      {batch && (
        <PhotoEditor
          order={order}
          close={() => setBatch(null)}
          batch={{
            files: batch,
            upload: (files) => upload.mutate(files),
            pending: upload.isPending,
            progress,
            finished: category === "finished",
          }}
        />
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
      {isDraft && approved && (
        <>
          <input
            hidden
            type="file"
            accept={accept}
            multiple
            aria-label="Choose replacement photos"
            ref={replaceInput}
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = "";
              if (files.length) {
                upload.reset();
                setAppend(false);
                setDraft(files);
              }
            }}
          />
          <Button
            type="button"
            variant="ghost"
            className="mt-1 text-[#724fae]"
            disabled={busy}
            onClick={() => replaceInput.current?.click()}
          >
            Replace approved draft
          </Button>
        </>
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
            {(order.items.length > 1 ||
              a.category === "finished" ||
              a.category === "draft") && (
              <span className="absolute inset-x-0 bottom-0 truncate px-1 bg-[#30234b]/80 py-1 text-[11px] font-semibold text-white">
                {order.items.length > 1 && category !== "draft" ? (
                  (order.items.find((item) => item.id === a.orderItemId)
                    ?.description ?? "Whole order")
                ) : ids.includes(a.id) ? (
                  a.orderItemId ? (
                    <>
                      <Check
                        size={13}
                        className="mr-1 inline"
                        aria-label="Approved"
                      />
                      {
                        order.items.find((i) => i.id === a.orderItemId)
                          ?.description
                      }
                    </>
                  ) : (
                    "Approved"
                  )
                ) : a.category === "draft" ? (
                  "Draft"
                ) : (
                  "Printed"
                )}
              </span>
            )}
          </button>
        ))}
      </div>
      {draft && (
        <ApprovalPhotos
          order={order}
          files={draft}
          append={append}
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
        description={
          active
            ? [
                order.items.find((i) => i.id === active.orderItemId)
                  ?.description ??
                  (order.items.length > 1 ? "Whole order" : null),
                timestamp(active.createdAt),
              ]
                .filter(Boolean)
                .join(" · ")
            : ""
        }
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
