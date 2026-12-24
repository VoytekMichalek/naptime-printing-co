import { money, type Report } from "@naptime/shared";
import { dateSpan } from "./parts";

export function IntervalTable({
  report,
  ops,
  select,
}: {
  report: Report;
  ops: boolean;
  select: (index: number) => void;
}) {
  const columns = ops
    ? ["New orders", "Order value", "Completed", "On time", "Avg. days"]
    : ["Money in", "Expenses", "Net", "Running net"];
  return (
    <>
      <p className="report-caption">
        Select a date range to inspect that interval on the chart.
      </p>
      <table
        className="interval-table"
        aria-label={
          ops ? "Order activity by interval" : "Cash flow by interval"
        }
      >
        <thead>
          <tr>
            <th scope="col">Period</th>
            {columns.map((name) => (
              <th scope="col" key={name}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {report.series.map((row, i) => {
            const values = ops
              ? [
                  row.placed.length,
                  money(row.booked),
                  row.completed.length,
                  row.rate === null ? "—" : row.rate + "%",
                  row.turnaround ?? "—",
                ]
              : [row.received, row.spent, row.net, row.running].map(money);
            return (
              <tr key={row.from}>
                <th scope="row">
                  <button onClick={() => select(i)}>{dateSpan(row)}</button>
                </th>
                {values.map((v, j) => (
                  <td key={columns[j]}>
                    <small>{columns[j]}</small>
                    {v}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}
