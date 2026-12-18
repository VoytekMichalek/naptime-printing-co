import { useQuery } from "@tanstack/react-query";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { productSchema, type Product } from "@naptime/shared";
import { api, send, useAction } from "../../lib/api";
import { Button } from "../../components/ui/button";
import {
  Heading,
  Panel,
  Field,
  Input,
  Textarea,
  Select,
  ErrorState,
  Loading,
} from "../../components/ui/primitives";
import { ProductPhotos } from "./ProductPhotos";

function Editor({ product: p }: { product?: Product }) {
  const navigate = useNavigate();
  const form = useForm<
    z.input<typeof productSchema>,
    unknown,
    z.output<typeof productSchema>
  >({
    resolver: zodResolver(productSchema),
    defaultValues: p ?? {
      name: "",
      slug: crypto.randomUUID(),
      category: "Personalised prints",
      description: "",
      personalisation: "",
      turnaround: "",
      priceMode: "quote",
      priceCents: null,
      availability: "Made to order",
      status: "draft",
      sortOrder: 6,
    },
  });
  const action = useAction(async (v: z.output<typeof productSchema>) => {
    const result = await send<Product>(
      "/admin/products" + (p ? "/" + p.id : ""),
      v,
      p ? "PUT" : "POST",
    );
    if (!p) navigate("/products/" + result.id);
  });
  const mode = form.watch("priceMode");
  return (
    <form
      className="space-y-5"
      onSubmit={form.handleSubmit((v) => action.mutate(v))}
    >
      <Panel>
        <div className="grid gap-5 md:grid-cols-2">
          <Field
            label="Product name"
            error={form.formState.errors.name?.message}
          >
            <Input {...form.register("name")} />
          </Field>
          <Field
            label="Category"
            error={form.formState.errors.category?.message}
          >
            <Input {...form.register("category")} />
          </Field>
          <Field
            label="Catalogue position"
            error={form.formState.errors.sortOrder?.message}
          >
            <Input
              type="number"
              min="0"
              {...form.register("sortOrder", { valueAsNumber: true })}
            />
          </Field>
        </div>
        <div className="mt-5 space-y-5">
          <Field
            label="Description"
            error={form.formState.errors.description?.message}
          >
            <Textarea rows={6} {...form.register("description")} />
          </Field>
          <Field label="Personalisation guidance">
            <Textarea {...form.register("personalisation")} />
          </Field>
          <Field label="Turnaround information">
            <Input {...form.register("turnaround")} />
          </Field>
        </div>
      </Panel>
      <Panel>
        <div className="grid gap-5 md:grid-cols-2">
          <Field label="Pricing">
            <Select {...form.register("priceMode")}>
              <option value="quote">Price per order</option>
              <option value="from">Starting price</option>
              <option value="fixed">Fixed price</option>
            </Select>
          </Field>
          {mode !== "quote" && (
            <Field
              label="Price (AUD)"
              error={form.formState.errors.priceCents?.message}
            >
              <Input
                type="number"
                min="0"
                step="0.01"
                value={(form.watch("priceCents") ?? 0) / 100}
                onChange={(e) =>
                  form.setValue(
                    "priceCents",
                    Math.round(Number(e.target.value) * 100),
                    { shouldDirty: true },
                  )
                }
              />
            </Field>
          )}
          <Field label="Availability">
            <Select {...form.register("availability")}>
              {["Made to order", "Available", "Temporarily unavailable"].map(
                (s) => (
                  <option key={s}>{s}</option>
                ),
              )}
            </Select>
          </Field>
          <Field label="Use in orders">
            <Select {...form.register("status")}>
              <option value="draft">Active</option>
              {p?.status === "published" && (
                <option value="published">Active (existing product)</option>
              )}
              <option value="archived">Archived</option>
            </Select>
          </Field>
        </div>
      </Panel>
      <div className="flex gap-3">
        <Button disabled={action.isPending}>
          {action.isPending ? "Saving…" : "Save product"}
        </Button>
      </div>
    </form>
  );
}
export function ProductEditor() {
  const { id } = useParams();
  const q = useQuery({
    queryKey: ["product", id],
    queryFn: () => api<Product>("/admin/products/" + id),
    enabled: id !== "new",
  });
  if (id !== "new" && q.isPending) return <Loading />;
  if (q.error) return <ErrorState error={q.error} />;
  return (
    <>
      <Link to="/products" className="mb-4 block text-sm text-stone-500">
        ← Products
      </Link>
      <Heading
        title={q.data?.name ?? "New product"}
        description="Save details and default pricing for future orders."
      />

      <Editor key={q.data?.version ?? "new"} product={q.data} />
      {q.data && (
        <div className="mt-6">
          <ProductPhotos key={q.data.version} product={q.data} />
        </div>
      )}
    </>
  );
}
