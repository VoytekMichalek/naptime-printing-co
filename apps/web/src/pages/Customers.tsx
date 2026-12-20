import { usePageState } from "../components/StudioScreen";
import { Link } from "react-router-dom";
import { ChevronRight, UserRoundPlus, Search } from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { customerSchema, type Customer } from "@naptime/shared";
import { api, send, useAction, queryClient } from "../lib/api";
import { Button } from "../components/ui/button";
import {
  Heading,
  Panel,
  Input,
  Field,
  Textarea,
  Modal,
  ErrorState,
  Empty,
  Loading,
} from "../components/ui/primitives";
export function CustomerForm({
  customer,
  done,
}: {
  customer: Customer | null;
  done: (saved: Customer) => void;
}) {
  const form = useForm<
    z.input<typeof customerSchema>,
    unknown,
    z.output<typeof customerSchema>
  >({
    resolver: zodResolver(customerSchema),
    defaultValues: customer
      ? { ...customer, email: customer.email ?? "" }
      : { name: "", email: "", socialContact: "", phone: "", notes: "" },
  });
  const action = useAction(async (v: z.output<typeof customerSchema>) => {
    const saved = await send<Customer>(
      "/admin/customers" + (customer ? "/" + customer.id : ""),
      v,
      customer ? "PUT" : "POST",
    );
    queryClient.setQueryData<Customer[]>(["customers"], (current = []) =>
      [...current.filter((record) => record.id !== saved.id), saved].sort(
        (a, b) => a.name.localeCompare(b.name),
      ),
    );
    done(saved);
  });
  return (
    <form
      className="space-y-4"
      onSubmit={form.handleSubmit((v) => action.mutate(v))}
    >
      {(["name", "email", "socialContact", "phone"] as const).map((key) => (
        <Field
          key={key}
          label={
            {
              name: "Name",
              email: "Email (optional)",
              socialContact: "Social contact",
              phone: "Phone",
            }[key]
          }
          error={form.formState.errors[key]?.message}
        >
          <Input
            type={key === "email" ? "email" : key === "phone" ? "tel" : "text"}
            autoComplete={
              key === "socialContact" ? "off" : key === "phone" ? "tel" : key
            }
            placeholder={
              {
                name: "Full name",
                email: "name@example.com",
                socialContact: "Instagram handle or profile link",
                phone: "Mobile or landline",
              }[key]
            }
            {...form.register(key)}
          />
        </Field>
      ))}
      <Field label="Private notes">
        <Textarea
          rows={2}
          placeholder="Preferences, pickup instructions or reminders"
          maxLength={4000}
          {...form.register("notes")}
        />
      </Field>
      <Button disabled={action.isPending}>Save customer</Button>
    </form>
  );
}
export function Customers() {
  const q = useQuery({
    queryKey: ["customers"],
    queryFn: () => api<Customer[]>("/admin/customers"),
  });
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = usePageState("search", "");
  const rows = q.data?.filter((c) =>
    [c.name, c.email, c.phone, c.socialContact]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  return (
    <>
      <Heading
        title="Customers"
        filter={
          <div className="relative">
            <Search
              size={18}
              className="absolute top-3.5 left-3 text-[#847892]"
            />
            <Input
              aria-label="Search customers"
              type="search"
              className="pl-10!"
              placeholder="Search customers…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        }
      >
        <Button onClick={() => setAdding(true)}>
          <UserRoundPlus size={17} />
          Add customer
        </Button>
      </Heading>
      <Panel>
        {q.isPending ? (
          <Loading />
        ) : q.error ? (
          <ErrorState error={q.error} />
        ) : !rows?.length ? (
          <Empty>
            {search
              ? "No matching customers."
              : "Add your first customer here or on a new order."}
          </Empty>
        ) : (
          <ul className="divide-y divide-[#efecf3]">
            {rows.map((c) => (
              <li key={c.id}>
                <Link to={"/customers/" + c.id} className="customer-row">
                  <Avatar name={c.name} />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold [overflow-wrap:anywhere]">
                      {c.name}
                    </p>
                    <p className="truncate text-sm text-[#756c82]">
                      {c.email ||
                        c.phone ||
                        c.socialContact ||
                        "No contact details"}
                    </p>
                  </div>
                  <span className="hidden max-w-[30%] truncate text-sm text-[#766d84] md:block">
                    {c.email || c.phone ? c.socialContact : ""}
                  </span>
                  <span className="shrink-0 text-xs font-semibold text-[#7256a6] sm:ml-5 sm:text-sm">
                    {c._count?.orders ?? 0}{" "}
                    {c._count?.orders === 1 ? "order" : "orders"}
                  </span>
                  <ChevronRight size={17} className="text-[#9c93ab]" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Modal
        title="Add customer"
        description="A name is enough to start. Only your studio can see these details."
        open={adding}
        onOpenChange={setAdding}
      >
        <CustomerForm customer={null} done={() => setAdding(false)} />
      </Modal>
    </>
  );
}
export function Avatar({ name }: { name: string }) {
  const tone = [
    "bg-[#ffe9df] text-[#a35437]",
    "bg-[#e2f3ed] text-[#297761]",
    "bg-[#ede6ff] text-[#7351b5]",
  ][name.charCodeAt(0) % 3];
  return (
    <span
      aria-hidden
      className={
        "display grid size-10 shrink-0 place-items-center rounded-2xl text-lg " +
        tone
      }
    >
      {name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((n) => n[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}
