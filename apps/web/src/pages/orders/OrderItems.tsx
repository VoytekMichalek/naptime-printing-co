import { useState } from "react";
import { useFieldArray, type UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import type { LibraryProduct, newOrderSchema, Order } from "@naptime/shared";
import { Plus, Trash2, Sparkles } from "lucide-react";
import { AddProduct, useLibrary } from "../products/Products";
import { Button } from "../../components/ui/button";
import { Picker } from "../../components/ui/Picker";
import {
  SectionTitle,
  Panel,
  Field,
  Input,
  Textarea,
  ErrorState,
} from "../../components/ui/primitives";
export const blankItem = {
  description: "",
  personalisation: "",
  quantity: 1,
  unitPriceCents: 0,
  requiresVinyl: false,
};
export function productItem(product: LibraryProduct) {
  return {
    ...blankItem,
    productId: product.id,
    description: product.name,
    unitPriceCents: product.defaultPriceCents ?? 0,
    requiresVinyl: product.requiresVinyl,
  };
}

type OrderForm = UseFormReturn<
  z.input<typeof newOrderSchema>,
  unknown,
  z.output<typeof newOrderSchema>
>;
export function OrderItems({
  form,
  order,
}: {
  form: OrderForm;
  order?: Order;
}) {
  const [adding, setAdding] = useState<number | null>(null);
  const library = useLibrary();
  const { errors } = form.formState;
  const items = form.watch("items");
  function link(i: number, product?: LibraryProduct) {
    const before = items[i];
    if (!before) return;
    const previous = library.data?.find((p) => p.id === before.productId);
    // Linking a saved line files it in the library without changing the job.
    if (!before.id && before.productId !== product?.id) {
      const defaults = product ? productItem(product) : blankItem;
      if (
        product?.defaultPriceCents != null ||
        before.unitPriceCents === previous?.defaultPriceCents
      )
        form.setValue(`items.${i}.unitPriceCents`, defaults.unitPriceCents);
      form.setValue(`items.${i}.requiresVinyl`, defaults.requiresVinyl);
    }
    form.setValue(`items.${i}.productId`, product?.id ?? null);
    if (
      product &&
      (!before.description.trim() ||
        (!before.id && before.description === previous?.name))
    )
      form.setValue(`items.${i}.description`, product.name, {
        shouldValidate: true,
      });
  }
  const resets =
    !!order?.approvedAt &&
    (items.length !== order.items.length ||
      items.some((item, i) => {
        const original = order.items[i];
        return (
          !original ||
          item.id !== original.id ||
          item.quantity !== original.quantity ||
          item.description !== original.description ||
          item.personalisation !== original.personalisation ||
          item.requiresVinyl !== original.requiresVinyl
        );
      }));
  const lines = useFieldArray({
    control: form.control,
    name: "items",
    keyName: "fieldKey",
  });
  return (
    <Panel>
      <div className="entry-title">
        <SectionTitle
          icon={Sparkles}
          tone="bg-[#ffe7dc] text-[#b95c38]"
          title="What are we making?"
        />
      </div>
      {library.error && <ErrorState error={library.error} />}
      {resets && (
        <p className="mb-3 rounded-xl bg-[#fff4dc] p-3 text-sm">
          These item changes will return the order to Design. Previous files
          will stay available.
        </p>
      )}
      {adding !== null && (
        <AddProduct
          close={() => setAdding(null)}
          select={(product) => link(adding, product)}
        />
      )}
      {lines.fields.map((field, i) => (
        <div
          key={field.fieldKey}
          className="space-y-4 border-b border-[#ede7f3] pb-5 not-first:mt-4 last-of-type:border-0"
        >
          {lines.fields.length > 1 && (
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#765baa]">Item {i + 1}</h3>
              <Button
                type="button"
                variant="ghost"
                className="text-[#a44160]"
                onClick={() => lines.remove(i)}
              >
                <Trash2 size={16} /> Remove
              </Button>
            </div>
          )}
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
            <Field label="Product (optional)">
              <Picker
                value={items[i]?.productId ?? ""}
                placeholder={
                  items[i]?.productId && library.data
                    ? "Deleted product"
                    : "Custom item"
                }
                choices={[
                  ["", "Custom item"],
                  ...(library.data ?? []).map((p) => [p.id, p.name] as const),
                ]}
                onPick={(id) =>
                  link(
                    i,
                    library.data?.find((p) => p.id === id),
                  )
                }
              />
            </Field>
            <Button
              type="button"
              variant="outline"
              className="size-11 px-0 text-[#7354b0]"
              aria-label="Add product"
              onClick={() => setAdding(i)}
            >
              <Plus size={19} />
            </Button>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-3 md:grid-cols-[minmax(0,1fr)_100px_190px]">
            <div className="max-md:col-span-2">
              <Field
                label="Description"
                error={
                  errors.items?.[i]?.description
                    ? "Describe the item in 300 characters or less."
                    : undefined
                }
              >
                <Input
                  placeholder="e.g. Rainbow name sign"
                  maxLength={300}
                  {...form.register(`items.${i}.description`)}
                />
              </Field>
            </div>
            <Field
              label="Quantity"
              error={errors.items?.[i]?.quantity?.message}
            >
              <Input
                type="number"
                inputMode="numeric"
                min="1"
                max="10000"
                {...form.register(`items.${i}.quantity`, {
                  valueAsNumber: true,
                })}
              />
            </Field>
            <Field
              label="Agreed unit price (AUD)"
              error={errors.items?.[i]?.unitPriceCents?.message}
            >
              <Input
                key={items[i]?.productId ?? "custom"}
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                placeholder="0.00"
                defaultValue={
                  items[i]?.unitPriceCents
                    ? (items[i].unitPriceCents / 100).toFixed(2)
                    : ""
                }
                onChange={(e) =>
                  form.setValue(
                    `items.${i}.unitPriceCents`,
                    Math.round(Number(e.target.value) * 100),
                  )
                }
              />
            </Field>
          </div>
          <Field label="Personalisation">
            <Textarea
              rows={2}
              placeholder="Names, colours, sizes or special requests"
              maxLength={4000}
              {...form.register(`items.${i}.personalisation`)}
            />
          </Field>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl bg-[#faf8fd] px-3 text-sm has-checked:bg-[#ffefe5]">
            <input
              type="checkbox"
              {...form.register(`items.${i}.requiresVinyl`)}
            />{" "}
            Requires vinyl cutting
          </label>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        className="w-full border-dashed border-[#cabbeb] bg-[#f9f6ff] text-[#714ba9]"
        disabled={lines.fields.length >= 100}
        onClick={() => lines.append({ ...blankItem })}
      >
        <Plus size={17} /> Add another item
      </Button>
    </Panel>
  );
}
