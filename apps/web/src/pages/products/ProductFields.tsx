import { type LibraryProduct, money, toCents } from "@naptime/shared";
import { duration } from "../../lib/printTime";
import { Field, Input } from "../../components/ui/primitives";

export function productValues(product?: LibraryProduct) {
  const time = product?.printMinutes;
  return {
    name: product?.name ?? "",
    hours: time == null ? "" : String(Math.floor(time / 60)),
    minutes: time == null ? "" : String(time % 60),
    price:
      product?.defaultPriceCents == null
        ? ""
        : (product.defaultPriceCents / 100).toFixed(2),
    requiresVinyl: product?.requiresVinyl ?? false,
  };
}
type Values = ReturnType<typeof productValues>;

export function productInput({
  name,
  price,
  hours,
  minutes,
  requiresVinyl,
}: Values) {
  return {
    name,
    defaultPriceCents: price ? toCents(price) : null,
    printMinutes:
      hours || minutes ? Number(hours) * 60 + Number(minutes) : null,
    requiresVinyl,
  };
}

export function productDefaults(product: LibraryProduct) {
  return [
    product.defaultPriceCents !== null &&
      money(product.defaultPriceCents) + " each",
    product.requiresVinyl && "Vinyl cutting",
    product.printMinutes != null &&
      duration(product.printMinutes) + " print time each",
  ]
    .filter(Boolean)
    .join(" · ");
}

export function ProductFields({
  value,
  onChange,
}: {
  value: Values;
  onChange: (value: Values) => void;
}) {
  return (
    <>
      <Field label="Product name">
        <Input
          autoComplete="off"
          required
          maxLength={120}
          placeholder="e.g. Santa Board"
          value={value.name}
          onChange={(e) => onChange({ ...value, name: e.target.value })}
        />
      </Field>
      <Field
        label="Default unit price (AUD)"
        hint="Leave blank to price each order individually."
      >
        <Input
          type="number"
          min="0"
          max="1000000"
          step="0.01"
          inputMode="decimal"
          placeholder="Optional"
          value={value.price}
          onChange={(e) => onChange({ ...value, price: e.target.value })}
        />
      </Field>
      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-semibold">
          Estimated print time per item
        </legend>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Hours">
            <Input
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              placeholder="0"
              value={value.hours}
              onChange={(e) => onChange({ ...value, hours: e.target.value })}
            />
          </Field>
          <Field label="Minutes">
            <Input
              type="number"
              inputMode="numeric"
              min="0"
              max="59"
              step="1"
              placeholder="0"
              value={value.minutes}
              onChange={(e) => onChange({ ...value, minutes: e.target.value })}
            />
          </Field>
        </div>
        <p className="mt-1 text-xs text-stone-500">
          Applies to all unprinted units. Leave both blank if unknown.
        </p>
      </fieldset>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl bg-[#faf8fd] px-3 text-sm has-checked:bg-[#ffefe5]">
        <input
          type="checkbox"
          checked={value.requiresVinyl}
          onChange={(e) =>
            onChange({ ...value, requiresVinyl: e.target.checked })
          }
        />
        Requires vinyl cutting by default
      </label>
    </>
  );
}
