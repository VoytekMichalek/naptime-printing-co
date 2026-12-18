import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { standardSources } from "@naptime/shared";
import { api } from "../../lib/api";
import { Picker } from "../../components/ui/Picker";
import { Field, Input } from "../../components/ui/primitives";

export function OrderSource({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const sources = useQuery({
    queryKey: ["order-sources"],
    queryFn: () => api<string[]>("/admin/orders/sources"),
  });
  const [custom, setCustom] = useState<string | null>(
    value === "Other" ? "" : null,
  );
  const choices = [...standardSources, ...(sources.data ?? [])].filter(
    (s) => s !== "Other",
  );
  if (custom === null && !choices.includes(value)) choices.push(value);
  return (
    <div className="grid min-w-0 content-start gap-3">
      <Field
        label="Source"
        hint={
          sources.error
            ? "Saved sources could not load. Choose Other to enter a name."
            : undefined
        }
      >
        <Picker
          value={custom === null ? value : "Other"}
          choices={[...choices, "Other"]}
          onPick={(source) => {
            setCustom(source === "Other" ? "" : null);
            onChange(source);
          }}
        />
      </Field>
      {custom !== null && (
        <Field
          label="New source"
          hint="Save the order to add this choice. Leave blank to keep Other."
          error={error}
        >
          <Input
            maxLength={60}
            placeholder="e.g. School market"
            value={custom}
            onChange={(e) => {
              setCustom(e.target.value);
              onChange(e.target.value.trim() || "Other");
            }}
          />
        </Field>
      )}
    </div>
  );
}
