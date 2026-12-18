import { useState } from "react";
import { ArrowUp, ArrowDown, Trash2 } from "lucide-react";
import type { Product, ProductImage } from "@naptime/shared";
import { send, api, useAction } from "../../lib/api";
import { Upload } from "../../components/Upload";
import { Button } from "../../components/ui/button";
import { Field, Input, Panel, Modal } from "../../components/ui/primitives";
export function ProductPhotos({ product: p }: { product: Product }) {
  const [photos, setPhotos] = useState(p.images),
    [alt, setAlt] = useState(""),
    [removing, setRemoving] = useState<ProductImage | null>(null);
  const save = useAction(() =>
    send(
      "/admin/products/" + p.id + "/images",
      {
        version: p.version,
        images: photos.map(({ id, alt }) => ({ id, alt })),
      },
      "PUT",
    ),
  );
  const remove = useAction(
    () =>
      api(
        "/admin/products/" +
          p.id +
          "/images/" +
          removing?.id +
          "?version=" +
          p.version,
        { method: "DELETE" },
      ),
    () => setRemoving(null),
  );
  function move(index: number, step: number) {
    const copy = [...photos];
    const target = index + step;
    if (target < 0 || target >= copy.length) return;
    [copy[index], copy[target]] = [copy[target]!, copy[index]!];
    setPhotos(copy);
  }
  return (
    <Panel>
      <h2 className="mb-2 text-lg font-semibold">Product photos</h2>
      <p className="mb-5 text-sm text-stone-500">
        The first image appears in Products. Attach customer photos to their
        order instead.
      </p>
      <div className="mb-5 space-y-4">
        {photos.map((photo, i) => (
          <div key={photo.id} className="flex flex-wrap items-center gap-3">
            <img
              src={photo.url}
              alt={photo.alt}
              className="size-20 rounded-lg object-cover"
            />
            <div className="min-w-40 flex-1">
              <Field label={"Photo " + (i + 1) + " description"}>
                <Input
                  value={photo.alt}
                  onChange={(e) =>
                    setPhotos(
                      photos.map((x) =>
                        x.id === photo.id ? { ...x, alt: e.target.value } : x,
                      ),
                    )
                  }
                />
              </Field>
            </div>
            <Button
              variant="ghost"
              aria-label={"Move photo " + (i + 1) + " earlier"}
              disabled={i === 0}
              onClick={() => move(i, -1)}
            >
              <ArrowUp size={16} />
            </Button>
            <Button
              variant="ghost"
              aria-label={"Move photo " + (i + 1) + " later"}
              disabled={i === photos.length - 1}
              onClick={() => move(i, 1)}
            >
              <ArrowDown size={16} />
            </Button>
            <Button
              variant="ghost"
              aria-label={"Remove photo " + (i + 1)}
              onClick={() => setRemoving(photo)}
            >
              <Trash2 size={16} />
            </Button>
          </div>
        ))}
      </div>
      {photos.length > 0 && (
        <Button
          variant="outline"
          className="mb-6"
          disabled={save.isPending}
          onClick={() => save.mutate()}
        >
          Save photo order & descriptions
        </Button>
      )}
      <Field
        label="Describe the new photo"
        hint="Describe what someone should know if they cannot see the image."
      >
        <Input
          value={alt}
          onChange={(e) => setAlt(e.target.value)}
          placeholder="e.g. Pink bubble letters spelling…"
        />
      </Field>
      {alt.trim() && (
        <div className="mt-3">
          <Upload
            key={p.version}
            accept="image/jpeg,image/png,image/webp"
            label="Add a product photo"
            url={
              "/products/" +
              p.id +
              "/files?version=" +
              p.version +
              "&alt=" +
              encodeURIComponent(alt)
            }
            done={() => setAlt("")}
          />
        </div>
      )}
      <Modal
        title="Remove this product photo?"
        description="It will disappear from the product gallery. Private order files are unaffected."
        open={!!removing}
        onOpenChange={(v) => {
          if (!v) setRemoving(null);
        }}
      >
        <Button
          variant="destructive"
          disabled={remove.isPending}
          onClick={() => remove.mutate()}
        >
          Remove photo
        </Button>
      </Modal>
    </Panel>
  );
}
