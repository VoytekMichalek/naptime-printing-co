import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { type LibraryProduct, editLibraryProductSchema } from "@naptime/shared";
import { ProductFields, productValues, productInput } from "./ProductFields";
import { send, queryClient } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Modal, ErrorState } from "../../components/ui/primitives";

export function ProductActions({ product: p }: { product: LibraryProduct }) {
  const [mode, setMode] = useState<"edit" | "delete" | null>(null);
  const [values, setValues] = useState(() => productValues(p));
  const initial = productValues(p);
  const unchanged =
    values.name.trim() === p.name &&
    values.price === initial.price &&
    values.hours === initial.hours &&
    values.minutes === initial.minutes &&
    values.requiresVinyl === p.requiresVinyl;
  const navigate = useNavigate();
  const deleting = mode === "delete";
  const save = useMutation({
    mutationFn: async () => {
      const path = "/admin/library/" + p.id;
      if (deleting) return send(path, { version: p.version }, "DELETE");
      return send(
        path,
        editLibraryProductSchema.parse({
          ...productInput(values),
          version: p.version,
        }),
        "PUT",
      );
    },
    onSuccess: async () => {
      setMode(null);
      if (deleting) {
        queryClient.setQueryData<LibraryProduct[]>(["library"], (list) =>
          list?.filter((i) => i.id !== p.id),
        );
        navigate("/products", { replace: true });
      }
      await queryClient.invalidateQueries({
        predicate: (q) =>
          q.queryKey[0] !== "me" &&
          !(deleting && q.queryKey[0] === "library" && q.queryKey[1] === p.id),
      });
      if (deleting) queryClient.removeQueries({ queryKey: ["library", p.id] });
    },
  });
  function open(next: "edit" | "delete") {
    save.reset();
    setValues(productValues(p));
    setMode(next);
  }
  return (
    <>
      <div className="flex max-w-full flex-wrap items-center gap-2">
        <Button
          variant="outline"
          aria-label="Edit product"
          onClick={() => open("edit")}
          className="px-3"
        >
          <Pencil size={16} />
          Edit
        </Button>
        <Button
          variant="outline"
          aria-label="Delete product"
          onClick={() => open("delete")}
          className="px-3 text-[#aa3854]"
        >
          <Trash2 size={16} />
          <span className="hidden sm:inline">Delete</span>
        </Button>
        <Button asChild className="px-3">
          <Link to={"/orders/new?product=" + p.id}>
            <Plus size={17} />
            New order
          </Link>
        </Button>
      </div>
      <Modal
        title={deleting ? "Delete product?" : "Edit product"}
        description={
          deleting
            ? "This removes the product and its gallery from Products. Existing orders, their photos and payment history stay intact."
            : "The name appears on linked orders. Price and vinyl defaults apply only to new items."
        }
        open={mode !== null}
        onOpenChange={(v) => {
          if (!v && !save.isPending) setMode(null);
        }}
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          {deleting ? (
            <div className="rounded-xl bg-[#fff3f4] p-3 text-sm [overflow-wrap:anywhere]">
              <strong className="block">{p.name}</strong>
              {p.orderCount} linked {p.orderCount === 1 ? "order" : "orders"}
            </div>
          ) : (
            <ProductFields value={values} onChange={setValues} />
          )}
          {save.error && <ErrorState error={save.error} />}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={save.isPending}
              onClick={() => setMode(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant={deleting ? "destructive" : "default"}
              disabled={
                save.isPending ||
                (!deleting && (!values.name.trim() || unchanged))
              }
            >
              {deleting ? "Delete product" : "Save changes"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
