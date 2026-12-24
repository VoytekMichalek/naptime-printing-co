import { Progress, StageMenu } from "./Progress";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  awaitingPayment,
  handover,
  isCompleted,
  money,
  type Order,
} from "@naptime/shared";
import { api, today } from "../../lib/api";
import { Button } from "../../components/ui/button";
import {
  Heading,
  Panel,
  ErrorState,
  Loading,
} from "../../components/ui/primitives";
import { OrderNavigation } from "./OrderNavigation";
import { dateLabel, timestamp, activityDetail } from "../../lib/dates";
import { OrderStage } from "./OrderRow";
import { OrderForm } from "./OrderForm";
import { Payments } from "./Payments";
import { OrganisePhotos } from "./PhotoLinks";
import { OrderFiles } from "./OrderFiles";
import { OrderOverview } from "./OrderOverview";
export function OrderDetail() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const [tab, setTab] = useState(
      params.get("tab") === "payments"
        ? "Payments"
        : params.get("tab") === "files"
          ? "Files"
          : "Overview",
    ),
    [editing, setEditing] = useState(false);
  const q = useQuery({
    queryKey: ["order", id],
    queryFn: () => api<Order>("/admin/orders/" + id),
  });
  if (q.isPending) return <Loading />;
  if (q.error)
    return <ErrorState error={q.error} retry={() => void q.refetch()} />;
  const o = q.data;
  function jump(id: string) {
    setTab("Overview");
    requestAnimationFrame(() => {
      const section = document.getElementById(id);
      section?.scrollIntoView({ block: "start" });
      section?.focus({ preventScroll: true });
    });
  }
  return (
    <div className={editing ? "order-page mx-auto max-w-4xl" : "order-page"}>
      <OrderNavigation />
      <Heading
        title={o.reference + " · " + o.customer.name}
        description={
          (o.dueDate ? "Due " + dateLabel(o.dueDate) : "No due date") +
          " · " +
          (o.fulfilment === "pickup" ? "Local pickup" : "Postage")
        }
      >
        <div className="flex flex-wrap items-center gap-3">
          {isCompleted(o) && (
            <Button asChild variant="outline">
              <Link to="/completed">Completed</Link>
            </Button>
          )}
          {editing ? <OrderStage order={o} /> : <StageMenu order={o} />}
          <Button variant="outline" onClick={() => setEditing(!editing)}>
            {editing ? "Back to order" : "Edit order"}
          </Button>
          {!editing && (
            <Button
              variant="ghost"
              className="md:hidden"
              onClick={() => jump("order-notes")}
            >
              Notes
            </Button>
          )}
        </div>
      </Heading>
      {editing ? (
        <OrderForm key={o.version} order={o} done={() => setEditing(false)} />
      ) : (
        <>
          {awaitingPayment(o) && (
            <div
              role="status"
              className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 px-4 py-2 text-sm text-amber-950"
            >
              <span>
                <strong>{money(o.balanceCents)} owing.</strong> This order moves
                to Completed when paid in full.
              </span>
              <Button variant="outline" onClick={() => jump("order-payments")}>
                Go to payment
              </Button>
            </div>
          )}
          {o.dueDate &&
            o.dueDate < today() &&
            ![handover, "Cancelled"].includes(o.stage) && (
              <p
                role="status"
                className="mb-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-900"
              >
                This order is overdue. It was due {dateLabel(o.dueDate)}.
              </p>
            )}
          <Progress order={o} onJump={jump} />
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <nav
              className="order-sections w-full flex justify-between gap-1 rounded-2xl border border-[#e8e2f1] bg-white p-1 sm:w-fit sm:justify-start"
              aria-label="Order sections"
            >
              {["Overview", "Files", "Payments", "History"].map((t) => (
                <button
                  key={t}
                  aria-current={tab === t ? "page" : undefined}
                  onClick={() => setTab(t)}
                  className={
                    "flex-1 sm:flex-none rounded-xl px-1 sm:px-4 py-3 text-xs min-[390px]:text-[13px] sm:text-sm font-semibold " +
                    (tab === t
                      ? "bg-[#eee7fd] text-[#6647a5]"
                      : "text-[#70687e] hover:bg-[#f8f6fc]")
                  }
                >
                  {t}
                </button>
              ))}
            </nav>
            {(tab === "Overview" || tab === "Files") && (
              <OrganisePhotos order={o} />
            )}
          </div>
          {tab === "Overview" && <OrderOverview key={o.id} order={o} />}
          {tab === "Files" && <OrderFiles order={o} />}{" "}
          {tab === "Payments" && <Payments order={o} />}{" "}
          {tab === "History" && (
            <Panel>
              <h2 className="mb-5 text-lg font-semibold">Order history</h2>
              <ol className="space-y-5">
                {o.activities.map((a) => (
                  <li key={a.id} className="border-l-2 border-[#e0d4e4] pl-4">
                    <p className="text-sm font-semibold">
                      {a.action}{" "}
                      <span className="font-normal text-stone-500">
                        · {timestamp(a.createdAt)}
                      </span>
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-stone-600 [overflow-wrap:anywhere]">
                      {activityDetail(a)}
                    </p>
                    <p className="mt-1 text-xs text-stone-400">
                      {a.actorName ??
                        "Staff member (" + a.actorId.slice(0, 8) + ")"}
                    </p>
                  </li>
                ))}
              </ol>
            </Panel>
          )}
        </>
      )}
    </div>
  );
}
