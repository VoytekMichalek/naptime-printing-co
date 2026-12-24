import { useState } from "react";
import { ArrowLeftRight, ChevronDown } from "lucide-react";
import { money, type Report } from "@naptime/shared";
import { Modal } from "../../components/ui/primitives";
import { Picker } from "../../components/ui/Picker";
import { dateSpan } from "./parts";

type Row = [string, number | null, number | null, ((n: number) => string)?];
export function Comparison({
  ops,
  report,
  yearly,
  compare,
}: {
  ops: boolean;
  report: Report;
  yearly: boolean;
  compare: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const { current: c, prior: p } = report;
  const rows: Row[] = ops
    ? [
        ["New orders", c.placed.length, p.placed.length],
        ["Order value", c.booked, p.booked, money],
        ["Average order", c.avgOrder, p.avgOrder, money],
        ["Items ordered", c.units, p.units],
        ["Completed", c.completed.length, p.completed.length],
        ["Handed over", c.handedOver.length, p.handedOver.length],
        ["On time", c.rate, p.rate, (n) => n + "%"],
        [
          "Turnaround",
          c.turnaround,
          p.turnaround,
          (n) => n + (n === 1 ? " day" : " days"),
        ],
      ]
    : [
        ["Payments", c.payments, p.payments, money],
        ["Refunds", c.refunds, p.refunds, money],
        ["Money in", c.received, p.received, money],
        ["Supplies", c.spent - c.postage, p.spent - p.postage, money],
        ["Postage", c.postage, p.postage, money],
        ["Expenses", c.spent, p.spent, money],
        ["Net cash flow", c.net, p.net, money],
      ];
  return (
    <>
      <button
        aria-label="Compare periods"
        className="compare-periods"
        onClick={() => setOpen(true)}
      >
        <ArrowLeftRight size={15} />
        <span>Compared with {yearly ? "last year" : "previous period"}</span>
        <span className="inline-flex items-center gap-1">
          {dateSpan(p)} <ChevronDown size={15} />
        </span>
      </button>
      <Modal
        title="Compare periods"
        open={open}
        onOpenChange={setOpen}
        description="Choose the dates used for the changes on your report."
      >
        <Picker
          aria-label="Compare with"
          value={yearly ? "year" : "previous"}
          onPick={compare}
          choices={[
            ["previous", "Previous period"],
            ["year", "Same dates last year"],
          ]}
        />
        <div className="my-4 grid gap-1 text-sm text-[#695d7c]">
          <span>Selected · {dateSpan(c)}</span>
          <span>Earlier · {dateSpan(p)}</span>
        </div>
        <table className="compare-table">
          <thead>
            <tr>
              <th scope="col">Measure</th>
              <th scope="col">Selected</th>
              <th scope="col">Earlier</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, a, b, format = String]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td>{a === null ? "—" : format(a)}</td>
                <td>{b === null ? "—" : format(b)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Modal>
    </>
  );
}
