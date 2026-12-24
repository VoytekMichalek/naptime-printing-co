import { progressState, type StepState } from "./progressState";
import { PrintStep } from "./PrintStep";
import { estimate as timeLeft, missingEstimates } from "../../lib/printTime";
import { VinylStep, HandoverStep, StartDesign } from "./Progress";
import { Link } from "react-router-dom";
import { type ReactNode } from "react";
import { ArrowUpRight, UserRound, PackageCheck, Check } from "lucide-react";
import {
  approvedIds,
  handover,
  vinyl,
  type Order,
  money,
} from "@naptime/shared";
import { Panel } from "../../components/ui/primitives";
import { dateLabel } from "../../lib/dates";
import { Design } from "./Production";
import { OrderPhotos } from "./OrderPhotos";
import { OrderNotes } from "./OrderExtras";
import { PostageExpense } from "./PostageExpense";
import { OverviewPayments } from "./PaymentForm";

function Step({
  number,
  title,
  children,
  status,
}: {
  number: number;
  title: string;
  children: ReactNode;
  status: StepState;
}) {
  return (
    <section
      className="order-step outline-none"
      data-state={status}
      tabIndex={-1}
      id={"step-" + number}
    >
      <h2 className="display mb-3 flex items-center gap-3 text-xl">
        <span
          aria-hidden
          className={
            "grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold " +
            (status === "done"
              ? "bg-[#dcf3e8] text-[#257356]"
              : status === "current"
                ? "bg-[#7450b8] text-white ring-4 ring-[#f1ebff]"
                : "bg-[#f1eff6] text-[#786e87]")
          }
        >
          {status === "done" ? <Check size={18} /> : number}
        </span>
        {title}
      </h2>
      <div className="sm:pl-11">{children}</div>
    </section>
  );
}

export function OrderOverview({ order: o }: { order: Order }) {
  const handedOver = o.stage === handover;
  const { milestones, index, state } = progressState(o);
  const cutting = milestones.includes(vinyl);
  const ready = milestones.length - 2;

  const estimate = o.stage === "Enquiry";
  return (
    <div className="order-overview grid items-start gap-4 [overflow-wrap:anywhere] md:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] xl:gap-5">
      <Panel className="order-steps">
        <Step
          number={1}
          title={estimate ? "Enquiry details" : "Design & order details"}
          status={state(0)}
        >
          {o.items.map((i) => (
            <div key={i.id} className="mb-3 text-sm">
              <div className="flex justify-between gap-4 font-semibold">
                <h3>
                  {i.quantity} × {i.description}
                </h3>
                <span className="shrink-0">
                  {money(i.quantity * i.unitPriceCents)}
                </span>
              </div>
              {i.productId && i.product && (
                <Link
                  to={"/products/" + i.productId}
                  className="mt-1 mr-2 inline-flex items-center gap-1 rounded-lg bg-[#f2edfc] px-2 py-1 text-xs font-semibold text-[#664ba3]"
                >
                  {i.product.name} <ArrowUpRight size={13} />
                </Link>
              )}
              {i.requiresVinyl && (
                <span className="mt-1 inline-block rounded-lg bg-[#ffebdd] px-2 py-1 text-xs font-semibold text-[#a44f23]">
                  Vinyl cutting
                </span>
              )}
              {i.personalisation && (
                <p className="mt-1 whitespace-pre-wrap text-[#746982]">
                  {i.personalisation}
                </p>
              )}
            </div>
          ))}
          {o.postageCents > 0 && (
            <p className="mb-3 flex justify-between gap-2 text-sm">
              Postage charged <span>{money(o.postageCents)}</span>
            </p>
          )}
          <p className="mb-1 rounded-xl bg-[#f7f5fc] p-3 text-sm font-semibold">
            {estimate
              ? "Estimate: " + money(o.totalCents)
              : "Total: " +
                money(o.totalCents) +
                " · Balance: " +
                money(o.balanceCents)}
          </p>
          <OrderPhotos category="reference" order={o} />
          {estimate && <StartDesign order={o} />}
        </Step>
        <Step number={2} title="Design approval" status={state(1)}>
          {index < 0 ? (
            <p className="text-sm text-[#766b86]">
              {estimate
                ? "Start the design when this enquiry is confirmed."
                : "Reopen the order to continue."}
            </p>
          ) : (
            <Design key={approvedIds(o).join(",")} order={o} />
          )}
        </Step>
        <Step number={3} title="Printing" status={state(2)}>
          {o.printWork.remainingUnits > 0 && (
            <p className="mb-3 text-sm text-[#695e78]">
              Print time left · <strong>{timeLeft(o.printWork)}</strong>
              {o.printWork.unknownUnits > 0 &&
                " · " + missingEstimates(o.printWork.unknownUnits)}
            </p>
          )}
          {index < 1 ? (
            <p className="text-sm text-[#766b86]">
              Confirm approval before printing.
            </p>
          ) : (
            <div className="space-y-4">
              {!handedOver && <PrintStep order={o} />}
              {o.items.some(
                (item) => item.printedQuantity || item.partialPercent,
              ) && <OrderPhotos category="finished" order={o} />}
            </div>
          )}
        </Step>
        {cutting && (
          <Step number={4} title="Vinyl cutting" status={state(3)}>
            <VinylStep
              order={o}
              ready={index >= 1 && state(3) !== "done"}
              done={state(3) === "done"}
            />
          </Step>
        )}
        <Step
          number={milestones.length}
          title={o.fulfilment === "pickup" ? "Pickup" : "Shipping"}
          status={state(milestones.length - 1)}
        >
          <div className="mt-4 space-y-2 text-sm">
            {o.address && o.fulfilment === "postage" && (
              <p className="whitespace-pre-wrap">{o.address}</p>
            )}
            {handedOver && (
              <p className="flex items-center gap-2 text-[#746a81]">
                <PackageCheck size={18} className="shrink-0" />
                {o.fulfilment === "postage" ? "Shipped" : "Picked up"}
                {o.fulfilmentDate ? " " + dateLabel(o.fulfilmentDate) : ""}
              </p>
            )}
            {index < ready && (
              <p className="text-[#766b86]">
                {cutting
                  ? index === 2
                    ? "Finish vinyl cutting"
                    : state(3) === "done"
                      ? "Finish printing"
                      : "Finish printing and vinyl cutting"
                  : o.items.length > 1
                    ? "Mark every item printed"
                    : "Mark the order printed"}{" "}
                to record {o.fulfilment === "pickup" ? "pickup" : "shipping"}.
              </p>
            )}
            {o.fulfilment === "postage" && o.tracking && <p>{o.tracking}</p>}
          </div>
          <PostageExpense order={o} />
          {index === ready && <HandoverStep order={o} />}
        </Step>
      </Panel>
      <aside className="grid min-w-0 gap-4 xl:gap-5">
        <div
          id="order-payments"
          tabIndex={-1}
          className="scroll-mt-40 outline-none"
        >
          <OverviewPayments order={o} />
        </div>
        <div id="order-notes" tabIndex={-1} className="min-w-0 outline-none">
          <OrderNotes order={o} />
        </div>
        <Panel>
          <h2 className="mb-4 flex items-center gap-2">
            <UserRound size={20} className="text-[#7756ad]" />
            Customer
          </h2>
          <Link
            to={"/customers/" + o.customer.id}
            className="font-semibold text-[#6d4daa] hover:underline"
          >
            {o.customer.name} →
          </Link>
          <div className="mt-2 grid gap-2 text-sm text-[#70667e]">
            <p>
              {[o.source, o.customer.socialContact].filter(Boolean).join(" · ")}
            </p>
            {o.customer.email && (
              <a href={"mailto:" + o.customer.email}>{o.customer.email}</a>
            )}
            {o.customer.phone && (
              <a href={"tel:" + o.customer.phone.replace(/[^+0-9]/g, "")}>
                {o.customer.phone}
              </a>
            )}
            {o.conversationUrl && (
              <a
                className="inline-flex items-center gap-1 text-[#674ba3] underline"
                href={o.conversationUrl}
                target="_blank"
                rel="noreferrer"
              >
                Open conversation <ArrowUpRight size={16} />
              </a>
            )}
          </div>
        </Panel>
      </aside>
    </div>
  );
}
