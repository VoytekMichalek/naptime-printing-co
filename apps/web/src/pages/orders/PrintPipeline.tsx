import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Clock3 } from "lucide-react";
import type { OrderSummary } from "@naptime/shared";
import { Modal } from "../../components/ui/primitives";
import { dateLabel } from "../../lib/dates";
import { estimate, missingEstimates, pipeline } from "../../lib/printTime";

export function PrintPipeline({
  orders,
  filtered,
}: {
  orders: OrderSummary[];
  filtered: boolean;
}) {
  const [open, setOpen] = useState(false);
  const work = pipeline(orders);
  const remaining = orders
    .filter((o) => o.printWork.remainingUnits)
    .sort((a, b) => (a.dueDate ?? "z").localeCompare(b.dueDate ?? "z"));
  return (
    <>
      <button
        className="flex min-w-0 items-center gap-2.5 rounded-2xl border border-[#e5e2ef] bg-white px-3 py-3.5 text-left hover:border-[#bcaadb] md:px-3.5 lg:col-span-4 xl:col-span-1"
        onClick={() => setOpen(true)}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#fae7f3] text-[#a24280]">
          <Clock3 className="size-5" />
        </span>
        <span className="grid min-w-0 gap-0.5">
          <span className="text-xs font-medium text-[#726c7e] xl:text-sm">
            Print time left
          </span>
          <strong className="text-xl leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-2xl">
            {estimate(work)}
          </strong>
          {work.unknownUnits > 0 && (
            <span className="text-xs text-[#93511c]">
              {missingEstimates(work.unknownUnits)}
            </span>
          )}
        </span>
        <ChevronRight
          size={16}
          className="ml-auto hidden shrink-0 text-[#9887b4] lg:block xl:hidden"
        />
      </button>
      {open && (
        <Modal
          title="Print time left"
          open
          onOpenChange={setOpen}
          description="Remaining print time for confirmed orders in the selected stages and due dates. Search and payment filters don’t affect this total."
        >
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#f5f1fc] p-3">
            <strong className="text-xl">{estimate(work)}</strong>
            <span className="text-sm">
              {work.remainingUnits}{" "}
              {work.remainingUnits === 1 ? "unit" : "units"} remaining
            </span>
          </div>
          {work.unknownUnits > 0 && (
            <p className="my-3 text-sm text-[#93511c]">
              {missingEstimates(work.unknownUnits)}. Link custom items to a
              product and set its print time to include them.
            </p>
          )}
          <ul className="divide-y divide-[#eee9f4] text-sm">
            {remaining.map((o) => (
              <li key={o.id}>
                <Link
                  to={"/orders/" + o.id}
                  className="flex items-center justify-between gap-3 py-3 hover:text-[#6948a7]"
                >
                  <span className="grid min-w-0 gap-1 [overflow-wrap:anywhere]">
                    <strong>{o.customer.name}</strong>
                    <span className="text-xs text-[#726c7e]">
                      {o.reference} ·{" "}
                      {o.dueDate ? dateLabel(o.dueDate) : "No due date"}
                    </span>
                  </span>
                  <span className="grid gap-1 text-right">
                    <strong>{estimate(o.printWork)}</strong>
                    {o.printWork.unknownUnits > 0 && (
                      <span className="text-xs text-[#93511c]">
                        {missingEstimates(o.printWork.unknownUnits)}
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {!remaining.length && (
            <p className="my-3 text-sm">
              {filtered
                ? "No printing left for this selection."
                : "All confirmed printing is complete."}
            </p>
          )}
          <Link
            to="/products"
            className="mt-2 inline-flex items-center text-sm font-semibold text-[#6948a7]"
          >
            Manage product times <ChevronRight size={16} />
          </Link>
        </Modal>
      )}
    </>
  );
}
