import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import type { Enquiry } from "@naptime/shared";
import { api, send, useAction } from "../lib/api";
import { Button } from "../components/ui/button";
import {
  Heading,
  Panel,
  Input,
  Select,
  Field,
  Textarea,
  Modal,
  ErrorState,
  Empty,
  Loading,
  Pill,
} from "../components/ui/primitives";
function Detail({ enquiry: e, done }: { enquiry: Enquiry; done: () => void }) {
  const [notes, setNotes] = useState(e.notes),
    [status, setStatus] = useState(e.status);
  const navigate = useNavigate();
  const save = useAction(
    () =>
      send(
        "/admin/enquiries/" + e.id,
        {
          version: e.version,
          notes,
          read: true,
          ...(e.status !== "Converted" ? { status } : {}),
        },
        "PATCH",
      ),
    done,
  );
  const convert = useAction(async () => {
    const result = await send<{ id: string }>(
      "/admin/enquiries/" + e.id + "/convert",
      { version: e.version, notes },
    );
    navigate("/orders/" + result.id);
  });
  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-[#faf5f1] p-4 text-sm">
        <p className="font-semibold">
          {e.name} · {e.email}
        </p>
        <p className="mt-1">{e.socialContact}</p>
        <p className="mt-4">
          {e.quantity} × {e.product?.name ?? "Custom print"} · {e.fulfilment}
        </p>
        <p className="mt-1">Preferred date: {e.preferredDate ?? "Flexible"}</p>
        <p className="mt-4 whitespace-pre-wrap">{e.message}</p>
      </div>
      <Field label="Status">
        <Select
          value={status}
          disabled={e.status === "Converted"}
          onChange={(v) => setStatus(v.target.value)}
        >
          {["New", "Contacted", "Converted", "Closed"]
            .filter((s) => s !== "Converted" || e.status === s)
            .map((s) => (
              <option key={s}>{s}</option>
            ))}
        </Select>
      </Field>
      <Field label="Internal notes">
        <Textarea value={notes} onChange={(v) => setNotes(v.target.value)} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button disabled={save.isPending} onClick={() => save.mutate()}>
          Save & mark read
        </Button>
        {e.order ? (
          <Button asChild variant="outline">
            <Link to={"/orders/" + e.order.id}>Open {e.order.reference}</Link>
          </Button>
        ) : (
          <Button
            variant="outline"
            disabled={convert.isPending}
            onClick={() => convert.mutate()}
          >
            Create order
          </Button>
        )}
      </div>
      <p className="text-xs text-stone-500">
        Creating an order reuses an existing customer with the same email.
        Review the price before quoting.
      </p>
    </div>
  );
}
export function Enquiries() {
  const q = useQuery({
    queryKey: ["enquiries"],
    queryFn: () => api<Enquiry[]>("/admin/enquiries"),
  });
  const [filter, setFilter] = useState("All"),
    [search, setSearch] = useState(""),
    [selected, setSelected] = useState<Enquiry | null>(null);
  const mark = useAction((e: Enquiry) =>
    send(
      "/admin/enquiries/" + e.id,
      { version: e.version, read: false },
      "PATCH",
    ),
  );
  return (
    <>
      <Heading
        title="Enquiries"
        description="Review earlier website requests or turn them into orders."
      />
      <div className="mb-5 flex flex-wrap gap-3">
        <Input
          aria-label="Search enquiries"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name or reference…"
          className="max-w-sm"
        />
        <Select
          className="max-w-40"
          aria-label="Enquiry status"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          {["All", "Unread", "New", "Contacted", "Converted", "Closed"].map(
            (s) => (
              <option key={s}>{s}</option>
            ),
          )}
        </Select>
      </div>
      {q.isPending ? (
        <Loading />
      ) : q.error ? (
        <ErrorState error={q.error} />
      ) : (
        <Panel>
          <div className="divide-y divide-stone-100">
            {q.data
              .filter(
                (e) =>
                  (filter === "All" ||
                    (filter === "Unread" ? !e.readAt : e.status === filter)) &&
                  (e.name + " " + e.reference)
                    .toLowerCase()
                    .includes(search.toLowerCase()),
              )
              .map((e) => (
                <div key={e.id} className="flex items-center gap-3 py-4">
                  <button
                    className="flex flex-1 flex-wrap items-center justify-between gap-3 text-left"
                    onClick={() => setSelected(e)}
                  >
                    <div>
                      <p className="font-semibold">
                        {!e.readAt && (
                          <span
                            aria-label="Unread"
                            className="mr-2 inline-block size-2 rounded-full bg-purple-500"
                          />
                        )}
                        {e.name}
                        <span className="ml-2 text-xs font-normal text-stone-500">
                          {e.reference}
                        </span>
                      </p>
                      <p className="mt-1 text-sm text-stone-500">
                        {e.product?.name ?? "Custom print"} · {e.quantity} ·{" "}
                        {new Date(e.createdAt).toLocaleDateString("en-AU")}
                      </p>
                    </div>
                    <Pill>{e.status}</Pill>
                  </button>
                  {e.readAt && (
                    <Button
                      variant="ghost"
                      disabled={mark.isPending}
                      onClick={() => mark.mutate(e)}
                    >
                      Mark unread
                    </Button>
                  )}
                </div>
              ))}
          </div>
          {!q.data.length && (
            <Empty>
              No saved enquiries. For a new request, create an order directly.
            </Empty>
          )}
        </Panel>
      )}
      <Modal
        title={selected?.reference ?? "Enquiry"}
        description="Contact details and personalisation request"
        open={!!selected}
        onOpenChange={(v) => {
          if (!v) setSelected(null);
        }}
      >
        {selected && (
          <Detail enquiry={selected} done={() => setSelected(null)} />
        )}
      </Modal>
    </>
  );
}
