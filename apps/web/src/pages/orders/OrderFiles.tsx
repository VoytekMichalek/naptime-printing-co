import { itemChoices } from "./PhotoLinks";
import { FolderOpen } from "lucide-react";
import { SectionTitle } from "../../components/ui/primitives";
import { Picker } from "../../components/ui/Picker";
import { useState } from "react";
import { Download, FileBox } from "lucide-react";
import { approvedIds, type Order, type Asset } from "@naptime/shared";
import { api, useAction } from "../../lib/api";
import { Upload } from "../../components/Upload";
import { Button } from "../../components/ui/button";
import { Panel, Field, Pill } from "../../components/ui/primitives";
const categories = [
  ["reference", "Reference images"],
  ["draft", "Draft designs"],
  ["print", "Print files"],
  ["finished", "Finished photos"],
] as const;
export function OrderFiles({ order: o }: { order: Order }) {
  const [category, setCategory] = useState("reference"),
    [target, setTarget] = useState(""),
    [previous, setPrevious] = useState("");
  const item =
    target || (o.items.length === 1 || category === "print" ? "order" : "");
  const download = useAction(async (a: Asset) => {
    const result = await api<{ url: string }>(
      "/admin/files/" + a.id + "/download",
    );
    location.assign(result.url);
  });
  const candidates = o.assets
    .filter(
      (a) => a.category === category && (a.orderItemId ?? "order") === item,
    )
    .filter(
      (a) =>
        !o.assets.some((x) => x.groupId === a.groupId && x.version > a.version),
    );
  const previousId = candidates.some((a) => a.id === previous) ? previous : "";
  const params = new URLSearchParams({
    version: String(o.version),
    category,
    ...(item !== "order" ? { itemId: item } : {}),
    ...(previousId ? { previousId } : {}),
  });
  return (
    <Panel>
      <div className="entry-title">
        <SectionTitle
          icon={FolderOpen}
          title="Files for this order"
          tone="bg-[#ffe7dc] text-[#b95c38]"
        />
      </div>
      <p className="mt-2 mb-6 text-sm text-stone-500">
        Files are private to the studio. Previous versions stay available.
      </p>
      <div className="mb-4 grid gap-4 md:grid-cols-3">
        <Field label="File category">
          <Picker
            value={category}
            onPick={(v) => {
              setCategory(v);
              setPrevious("");
            }}
            choices={categories}
          />
        </Field>
        <Field label="Belongs to">
          <Picker
            value={item}
            placeholder="Choose an item…"
            onPick={(v) => {
              setTarget(v);
              setPrevious("");
            }}
            choices={itemChoices(o)}
          />
        </Field>
        <Field label="Version">
          <Picker
            disabled={!item}
            value={previousId}
            onPick={setPrevious}
            choices={[
              ["", "A new file"],
              ...candidates.map(
                (a) => [a.id, "Next version of " + a.originalName] as const,
              ),
            ]}
          />
        </Field>
      </div>
      {!item ? (
        <p className="rounded-xl bg-[#f5f1fc] p-4 text-sm text-[#66527f]">
          Choose an item or Whole order under Belongs to before adding a photo.
        </p>
      ) : (
        <Upload
          key={o.version}
          label="Add an order file"
          url={"/orders/" + o.id + "/files?" + params}
          accept={
            category === "print"
              ? ".3mf,.stl,image/jpeg,image/png,image/webp"
              : "image/jpeg,image/png,image/webp"
          }
          done={() => setPrevious("")}
        />
      )}
      {category === "draft" && o.approvedAssetId && (
        <p className="mt-3 text-sm text-amber-800">
          Adding a draft clears the current approval. Record approval of the new
          design before printing.
        </p>
      )}
      <div className="mt-6">
        {" "}
        {categories.map(([key, label]) => (
          <section key={key} className="mb-7">
            <h3 className="mb-3 text-sm font-semibold">{label}</h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {o.assets
                .filter((a) => a.category === key)
                .map((a) => (
                  <div
                    key={a.id}
                    className="overflow-hidden rounded-xl border border-stone-200"
                  >
                    {a.contentType.startsWith("image/") ? (
                      <img
                        src={"/api/admin/media/" + a.id}
                        alt={a.originalName}
                        className="aspect-[4/3] w-full bg-stone-100 object-contain"
                      />
                    ) : (
                      <div className="flex h-24 items-center justify-center bg-[#f4f0f5]">
                        <FileBox size={32} className="text-[#a88caf]" />
                      </div>
                    )}
                    <div className="space-y-2 p-3">
                      <p
                        className="truncate text-sm font-medium"
                        title={a.originalName}
                      >
                        {a.originalName}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <Pill>Version {a.version}</Pill>
                        {approvedIds(o).includes(a.id) && <Pill>Approved</Pill>}
                        <span className="text-xs text-stone-500">
                          {(a.size / 1024 / 1024).toFixed(1)} MB
                        </span>
                      </div>
                      <p className="text-xs text-stone-500">
                        {a.orderItemId
                          ? o.items.find((i) => i.id === a.orderItemId)
                              ?.description
                          : "Whole order"}
                      </p>
                      <Button
                        variant="outline"
                        className="w-full"
                        disabled={download.isPending}
                        onClick={() => download.mutate(a)}
                      >
                        <Download size={14} />
                        Download
                      </Button>
                    </div>
                  </div>
                ))}
            </div>
            {!o.assets.some((a) => a.category === key) && (
              <p className="text-xs text-stone-400">
                No {label.toLowerCase()} yet.
              </p>
            )}
          </section>
        ))}
      </div>{" "}
    </Panel>
  );
}
