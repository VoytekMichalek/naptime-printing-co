import { OrderItems, blankItem } from "./OrderItems";
import { useState } from "react";
import { CustomerForm } from "../Customers";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  handover,
  newOrderSchema,
  startingStages,
  type Order,
  type Customer,
  money,
} from "@naptime/shared";
import { UserRound, Truck, UserRoundPlus, Check } from "lucide-react";
import { api, send, useAction } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Calendar } from "../../components/ui/Calendar";
import { Picker } from "../../components/ui/Picker";
import {
  Modal,
  SectionTitle,
  Panel,
  Field,
  Input,
  Textarea,
  ErrorState,
} from "../../components/ui/primitives";

type FormInput = z.input<typeof newOrderSchema>;
type FormData = z.output<typeof newOrderSchema>;
export function OrderForm({
  order: o,
  product,
  done,
}: {
  order?: Order;
  product?: { id: string; name: string };
  done?: () => void;
}) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [adding, setAdding] = useState(false);
  const customers = useQuery({
    queryKey: ["customers"],
    queryFn: () => api<Customer[]>("/admin/customers"),
  });
  const form = useForm<FormInput, unknown, FormData>({
    resolver: zodResolver(newOrderSchema),
    defaultValues: o ?? {
      customerId: params.get("customer") ?? "",
      initialStage: "Design",
      source: "Instagram",
      conversationUrl: "",
      dueDate: null,
      notes: "",
      postageCents: 0,
      fulfilment: "pickup",
      address: "",
      tracking: "",
      fulfilmentDate: null,
      items: [
        product
          ? { ...blankItem, productId: product.id, description: product.name }
          : blankItem,
      ],
    },
  });
  const action = useAction(async (v: FormData) => {
    const { initialStage, ...details } = v;
    const saved = await send<Order>(
      "/admin/orders" + (o ? "/" + o.id : ""),
      o ? details : { ...details, initialStage },
      o ? "PUT" : "POST",
    );
    navigate("/orders/" + saved.id);
  }, done);
  const v = form.watch();
  const errors = form.formState.errors;
  const total = v.items.reduce(
    (sum, i) => sum + (i.quantity * i.unitPriceCents || 0),
    v.postageCents ?? 0,
  );
  const isQuote = (o?.stage ?? v.initialStage) === "Enquiry";
  return (
    <form
      className="order-entry mx-auto max-w-4xl space-y-4 sm:space-y-5"
      onSubmit={form.handleSubmit((data) => action.mutate(data))}
    >
      {customers.error && <ErrorState error={customers.error} />}
      <Panel>
        <div className="entry-title">
          <SectionTitle
            icon={UserRound}
            tone="bg-[#ece5ff] text-[#7753b8]"
            title="Order details"
          />
          <Button
            type="button"
            variant="ghost"
            className="px-1.5 text-[#714ab0]"
            onClick={() => setAdding(true)}
          >
            <UserRoundPlus size={17} /> Add customer
          </Button>
        </div>
        <div className="order-contact grid gap-4 sm:grid-cols-2">
          <Field
            label="Customer"
            error={
              errors.customerId
                ? "Choose a customer or add a new one."
                : undefined
            }
          >
            <Picker
              searchable
              placeholder={
                customers.isPending
                  ? "Loading…"
                  : customers.data?.length
                    ? "Choose customer"
                    : "Add your first customer above"
              }
              disabled={!customers.data?.length}
              value={v.customerId}
              choices={(customers.data ?? []).map(
                (c) =>
                  [
                    c.id,
                    [c.name, c.email || c.socialContact || c.phone]
                      .filter(Boolean)
                      .join(" · "),
                  ] as const,
              )}
              onPick={(id) =>
                form.setValue("customerId", id, { shouldValidate: true })
              }
            />
          </Field>
          {!o && (
            <Field label="Order status">
              <Picker
                value={v.initialStage ?? "Design"}
                choices={startingStages}
                onPick={(stage) =>
                  form.setValue(
                    "initialStage",
                    newOrderSchema.shape.initialStage.parse(stage),
                  )
                }
              />
            </Field>
          )}
          <Field label="Source">
            <Picker
              value={v.source}
              choices={newOrderSchema.shape.source.options}
              onPick={(source) =>
                form.setValue(
                  "source",
                  newOrderSchema.shape.source.parse(source),
                )
              }
            />
          </Field>
          <Field label="Due date" error={errors.dueDate?.message}>
            <Calendar
              value={v.dueDate}
              onPick={(d) => form.setValue("dueDate", d || null)}
            />
          </Field>
          <div className={o ? "" : "sm:col-span-2"}>
            <Field
              label="Conversation link"
              error={errors.conversationUrl?.message}
            >
              <Input
                type="url"
                placeholder="Chat link (optional)"
                {...form.register("conversationUrl")}
              />
            </Field>
          </div>
        </div>
        <Modal
          title="Add customer"
          description="Save a new contact and select them for this order."
          open={adding}
          onOpenChange={setAdding}
        >
          <div onSubmit={(e) => e.stopPropagation()}>
            <CustomerForm
              customer={null}
              done={(saved) => {
                form.setValue("customerId", saved.id, { shouldValidate: true });
                setAdding(false);
              }}
            />
          </div>
        </Modal>
      </Panel>
      <OrderItems form={form} order={o} />
      <Panel>
        <div className="entry-title">
          <SectionTitle
            icon={Truck}
            tone="bg-[#dcf4ed] text-[#28816e]"
            title="Pickup & postage"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Fulfilment">
            <Picker
              value={v.fulfilment}
              choices={[
                ["pickup", "Local pickup"],
                ["postage", "Postage"],
              ]}
              onPick={(value) =>
                form.setValue(
                  "fulfilment",
                  value === "postage" ? "postage" : "pickup",
                )
              }
            />
          </Field>
          {o?.stage === handover && (
            <Field label="Dispatch / pickup date">
              <Calendar
                required
                value={v.fulfilmentDate}
                onPick={(d) => form.setValue("fulfilmentDate", d)}
              />
            </Field>
          )}
          {(v.fulfilment === "postage" || !!v.postageCents) && (
            <Field
              label="Postage charge (AUD)"
              error={errors.postageCents?.message}
            >
              <Input
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                placeholder="0.00"
                defaultValue={
                  v.postageCents ? (v.postageCents / 100).toFixed(2) : ""
                }
                onChange={(e) =>
                  form.setValue(
                    "postageCents",
                    Math.round(Number(e.target.value) * 100),
                  )
                }
              />
            </Field>
          )}
          {v.fulfilment === "postage" && (
            <>
              <Field label="Tracking details">
                <Input
                  placeholder="Carrier and tracking number"
                  maxLength={1000}
                  {...form.register("tracking")}
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Private delivery address">
                  <Textarea
                    rows={2}
                    maxLength={2000}
                    {...form.register("address")}
                  />
                </Field>
              </div>
            </>
          )}
          <div className="sm:col-span-2">
            <Field label="Internal notes">
              <Textarea
                rows={2}
                maxLength={8000}
                placeholder="Anything to remember for this order?"
                {...form.register("notes")}
              />
            </Field>
          </div>
        </div>
      </Panel>
      {Object.keys(errors).length > 0 && (
        <ErrorState
          error={new Error("Check the highlighted fields before saving.")}
        />
      )}
      {action.error && <ErrorState error={action.error} />}
      <div className="entry-save">
        <span className="grid min-w-0">
          <span className="text-xs font-semibold text-[#726580]">
            {isQuote ? "Estimate" : "Agreed total"}
          </span>
          <strong className="display text-xl leading-tight [overflow-wrap:anywhere] sm:text-2xl">
            {money(total)}
          </strong>
        </span>
        <div className="flex shrink-0 gap-2">
          {done && (
            <Button
              className="max-sm:hidden"
              type="button"
              variant="outline"
              onClick={done}
            >
              Cancel
            </Button>
          )}
          <Button disabled={action.isPending}>
            <Check size={18} />
            {action.isPending ? "Saving…" : "Save order"}
          </Button>
        </div>
      </div>
    </form>
  );
}
