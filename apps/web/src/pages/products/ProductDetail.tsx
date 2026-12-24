import { ProductActions } from "./ProductActions";
import { productDefaults } from "./ProductFields";
import { useRef, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Images,
  ImagePlus,
  Download,
  ShoppingBag,
} from "lucide-react";
import { type ProductHistory, type LibraryPhoto } from "@naptime/shared";
import { api, queryClient } from "../../lib/api";
import { dateLabel } from "../../lib/dates";
import { Button } from "../../components/ui/button";
import {
  Heading,
  Panel,
  Modal,
  Loading,
  ErrorState,
  Empty,
} from "../../components/ui/primitives";
import { OrderStage } from "../orders/OrderRow";

function Gallery({ product: p }: { product: ProductHistory }) {
  const [active, setActive] = useState<LibraryPhoto | null>(null);
  const [filter, setFilter] = useState("All");
  const [progress, setProgress] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const upload = useMutation({
    mutationFn: async (files: File[]) => {
      let version = p.version;
      for (const [i, file] of files.entries()) {
        setProgress(`Saving photo ${i + 1} of ${files.length}…`);
        const body = new FormData();
        body.append("file", file);
        try {
          if (file.size > 20 * 1024 * 1024)
            throw new Error("Choose a JPEG, PNG or WebP up to 20 MB.");
          const result = await api<{ productVersion: number }>(
            `/admin/library/${p.id}/files?version=${version}`,
            { method: "POST", body },
          );
          version = result.productVersion;
        } catch (err) {
          throw new Error(
            `${file.name} — ${(err as Error).message} ${i} of ${files.length} saved.`,
          );
        }
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["library"] }),
  });
  const download = useMutation({
    mutationFn: async (id: string) => {
      const r = await api<{ url: string }>("/admin/files/" + id + "/download");
      location.assign(r.url);
    },
  });
  const visible = p.photos.filter(
    (photo) => filter === "All" || photo.kind === filter,
  );
  return (
    <Panel>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2">
          <Images size={20} className="text-[#7552ae]" />
          Photos ({p.photos.length})
        </h2>
        <input
          hidden
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          ref={picker}
          aria-label="Select product photos"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (files.length) {
              setFilter("All");
              upload.mutate(files);
            }
          }}
        />
        <Button
          variant="outline"
          disabled={upload.isPending}
          onClick={() => picker.current?.click()}
        >
          <ImagePlus size={16} />
          Add photos
        </Button>
      </div>
      {upload.isPending && (
        <p role="status" className="my-2 text-sm">
          {progress}
        </p>
      )}
      {upload.error && <ErrorState error={upload.error} />}
      {p.photos.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-1">
          {["All", "Printed", "Product"]
            .filter((k) => k === "All" || p.photos.some((a) => a.kind === k))
            .map((k) => (
              <button
                key={k}
                aria-pressed={filter === k}
                className="rounded-xl px-3 py-2 text-sm font-semibold text-[#736481] hover:bg-[#faf7ff] aria-pressed:bg-[#eee7fd] aria-pressed:text-[#6948a7]"
                onClick={() => setFilter(k)}
              >
                {k === "Product" ? "Other photos" : k}
              </button>
            ))}
        </div>
      )}
      {visible.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {visible.map((a) => (
            <button
              key={a.id}
              onClick={() => {
                download.reset();
                setActive(a);
              }}
              className="text-left"
            >
              <img
                className="aspect-square w-full rounded-xl bg-[#f3eef8] object-contain object-center"
                loading="lazy"
                alt={a.originalName}
                src={"/api/admin/media/" + a.id}
              />
              <span className="mt-2 block text-xs font-semibold text-[#654f88]">
                {a.kind === "Product" ? "Product photo" : a.kind}{" "}
                {a.shared ? " · Whole order" : ""}
              </span>
              <span className="text-xs text-[#776e83]">
                {a.reference || dateLabel(a.createdAt)}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <Empty>
          Add photos of earlier work here. Finished photos from linked orders
          appear automatically.
        </Empty>
      )}
      <Modal
        title={active?.originalName ?? "Photo"}
        description={active ? dateLabel(active.createdAt) : ""}
        open={!!active}
        onOpenChange={(v) => {
          if (!v) setActive(null);
        }}
      >
        {active && (
          <>
            <img
              className="max-h-[55dvh] w-full rounded-xl object-contain"
              alt={active.originalName}
              src={"/api/admin/media/" + active.id}
            />
            <div className="mt-4 flex flex-wrap gap-2">
              {active.orderId && (
                <Button asChild>
                  <Link
                    to={
                      "/orders/" +
                      active.orderId +
                      (active.shared ? "?tab=files" : "")
                    }
                  >
                    {active.shared ? "Organise photos on " : "Open "}
                    {active.reference}
                  </Link>
                </Button>
              )}
              <Button
                variant="outline"
                disabled={download.isPending}
                onClick={() => download.mutate(active.id)}
              >
                <Download size={16} />
                Download original
              </Button>
            </div>
            {download.error && <ErrorState error={download.error} />}
          </>
        )}
      </Modal>
    </Panel>
  );
}
export function ProductDetail() {
  const { id } = useParams();
  const q = useQuery({
    queryKey: ["library", id],
    queryFn: () => api<ProductHistory>("/admin/library/" + id),
  });
  if (q.isPending) return <Loading />;
  if (q.error) return <ErrorState error={q.error} />;
  const p = q.data;
  return (
    <div className="[overflow-wrap:anywhere]">
      <Link
        className="mb-4 inline-flex items-center text-sm text-[#6950ac]"
        to="/products"
      >
        <ChevronLeft size={16} /> Products
      </Link>
      <Heading
        title={p.name}
        description={
          p.made +
          " made · " +
          p.orderCount +
          (p.orderCount === 1 ? " order" : " orders") +
          (productDefaults(p) ? " · " + productDefaults(p) : "")
        }
      >
        <ProductActions product={p} />
      </Heading>
      <Gallery key={p.id} product={p} />
      <Panel className="mt-5">
        <h2 className="mb-4 flex items-center gap-2">
          <ShoppingBag size={20} className="text-[#7552ae]" />
          Order history
        </h2>
        {!p.orders.length && (
          <Empty>
            To include an earlier order, open Edit order and select this product
            on the matching item.
          </Empty>
        )}
        <ul className="divide-y divide-[#ede8f2]">
          {p.orders.map((o) => (
            <li key={o.id}>
              <Link
                to={"/orders/" + o.id}
                className="block rounded-xl py-4 hover:bg-[#faf7ff] sm:px-2"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-[#6f4fa7]">{o.reference}</strong>
                  <span className="font-semibold">{o.customer}</span>
                  <OrderStage order={o} />
                  <ChevronRight className="ml-auto" size={17} />
                </div>
                <p className="my-2 text-xs text-[#776e83]">
                  {dateLabel(o.createdAt)}
                </p>
                {o.items.map((item, i) => (
                  <p key={i} className="text-sm">
                    {item.quantity} × {item.description}
                    {item.personalisation ? " · " + item.personalisation : ""}
                  </p>
                ))}
              </Link>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
