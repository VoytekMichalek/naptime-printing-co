import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MessageSquareText, Plus } from "lucide-react";
import { orderNoteSchema, type Order } from "@naptime/shared";
import { queryClient, send, ApiError } from "../../lib/api";
import { Button } from "../../components/ui/button";
import { ErrorState, Panel, Textarea } from "../../components/ui/primitives";

import { timestamp } from "../../lib/dates";
export function refresh(order: Order) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ["library"] }),
    queryClient.invalidateQueries({ queryKey: ["customer", order.customerId] }),
    queryClient.invalidateQueries({ queryKey: ["order", order.id] }),
    queryClient.invalidateQueries({ queryKey: ["orders"] }),
  ]);
}
export function OrderNotes({ order }: { order: Order }) {
  const notes = order.activities.filter((a) => a.action === "Note");
  const form = useForm<{ note: string }>({
    defaultValues: { note: "" },
    resolver: zodResolver(orderNoteSchema.pick({ note: true })),
  });
  const save = useMutation({
    mutationFn: ({ note }: { note: string }) =>
      send<Order>(`/admin/orders/${order.id}/notes`, {
        note,
        version: order.version,
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(["order", order.id], updated);
      form.reset();
      return queryClient.invalidateQueries({
        predicate: (q) =>
          ["orders", "customer"].includes(String(q.queryKey[0])),
      });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409) return refresh(order);
    },
  });
  return (
    <Panel>
      <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
        <MessageSquareText size={19} className="text-[#7756ad]" />
        Notes
      </h2>
      {order.notes && (
        <p className="mb-4 rounded-xl bg-[#fff7e6] p-3 text-sm whitespace-pre-wrap [overflow-wrap:anywhere]">
          {order.notes}
        </p>
      )}
      <form
        data-swipe-blocked={form.formState.isDirty}
        className="space-y-3"
        onSubmit={form.handleSubmit((v) => save.mutate(v))}
      >
        <Textarea
          aria-label="New note"
          rows={2}
          placeholder="Add a private note…"
          maxLength={4000}
          readOnly={save.isPending}
          {...form.register("note")}
        />
        {save.error && <ErrorState error={save.error} />}
        <div className="flex justify-end">
          <Button disabled={save.isPending || !form.watch("note").trim()}>
            <Plus size={16} />
            {save.isPending ? "Saving…" : "Add note"}
          </Button>
        </div>
      </form>
      <ol className="max-h-72 divide-y divide-[#eeebf2] overflow-y-auto">
        {notes.map((n) => (
          <li key={n.id} className="pt-4 pb-3 last:pb-0">
            <p className="mb-1 text-xs text-[#716a80]">
              <strong>{n.actorName}</strong> · {timestamp(n.createdAt)}
            </p>
            <p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">
              {n.detail}
            </p>
          </li>
        ))}
      </ol>
      {!notes.length && !order.notes && (
        <p className="mt-3 text-sm text-[#777084]">No notes yet.</p>
      )}
    </Panel>
  );
}
