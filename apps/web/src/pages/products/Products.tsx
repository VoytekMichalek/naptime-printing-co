import { usePageState } from "../../components/StudioScreen";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Images, Plus, Search } from "lucide-react";
import { libraryProductSchema, type LibraryProduct } from "@naptime/shared";
import { api, queryClient, send, useAction } from "../../lib/api";
import { Button } from "../../components/ui/button";
import {
  ProductFields,
  productDefaults,
  productValues,
  productInput,
} from "./ProductFields";
import {
  Empty,
  ErrorState,
  Heading,
  Input,
  Loading,
  Modal,
} from "../../components/ui/primitives";

export function useLibrary() {
  return useQuery({
    queryKey: ["library"],
    queryFn: () => api<LibraryProduct[]>("/admin/library"),
  });
}

export function AddProduct({
  close,
  select,
}: {
  close: () => void;
  select?: (p: LibraryProduct) => void;
}) {
  const [values, setValues] = useState(() => productValues());
  const save = useAction(async () => {
    const created = await send<LibraryProduct>(
      "/admin/library",
      libraryProductSchema.parse(productInput(values)),
    );
    queryClient.setQueryData<LibraryProduct[]>(["library"], (list = []) =>
      [...list, created].sort((a, b) => a.name.localeCompare(b.name)),
    );
    select?.(created);
    close();
  });
  return (
    <Modal
      title="Add product"
      description="Set a print time, starting price and vinyl choice for this product."
      open
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          save.mutate();
        }}
      >
        <ProductFields value={values} onChange={setValues} />
        {save.error && <ErrorState error={save.error} />}
        <Button disabled={!values.name.trim() || save.isPending}>
          Save product
        </Button>
      </form>
    </Modal>
  );
}

export function Products() {
  const q = useLibrary();
  const [search, setSearch] = usePageState("search", "");
  const [adding, setAdding] = useState(false);
  const products = q.data?.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase().trim()),
  );
  return (
    <>
      <Heading
        title="Products"
        filter={
          <div className="relative">
            <Search
              size={18}
              className="absolute left-3 top-3.5 text-[#847892]"
            />
            <Input
              className="pl-10!"
              type="search"
              aria-label="Search products"
              placeholder="Search products…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        }
      >
        <Button onClick={() => setAdding(true)}>
          <Plus size={17} /> Add product
        </Button>
      </Heading>

      {q.isPending ? (
        <Loading />
      ) : q.error ? (
        <ErrorState error={q.error} />
      ) : !products?.length ? (
        <Empty>
          {search
            ? "No matching products."
            : "Add your first product to bring its orders and photos together."}
        </Empty>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
          {products.map((p) => (
            <Link
              key={p.id}
              className="overflow-hidden rounded-2xl border border-[#e8e3ef] bg-white hover:border-[#bcabda]"
              to={"/products/" + p.id}
            >
              <div className="relative grid aspect-[5/4] place-items-center bg-[#eee8fa]">
                {p.coverId ? (
                  <img
                    alt=""
                    loading="lazy"
                    className="absolute inset-0 size-full object-contain object-center"
                    src={"/api/admin/media/" + p.coverId}
                  />
                ) : (
                  <Images size={36} className="text-[#947ec0]" />
                )}
              </div>
              <div className="p-3 sm:p-4">
                <h2 className="display text-lg leading-tight [overflow-wrap:anywhere] sm:text-xl">
                  {p.name}
                </h2>
                <p className="mt-1 text-sm font-semibold text-[#6948a7] empty:hidden">
                  {productDefaults(p)}
                </p>
                <p className="mt-2 text-xs text-[#70627e] sm:text-sm">
                  {p.made} made · {p.orderCount}{" "}
                  {p.orderCount === 1 ? "order" : "orders"}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
      {adding && (
        <AddProduct
          close={() => setAdding(false)}
          select={() => setSearch("")}
        />
      )}
    </>
  );
}
