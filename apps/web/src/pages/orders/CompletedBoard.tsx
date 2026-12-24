import type { OrderSummary } from "@naptime/shared";
import { CardDetails } from "./Kanban";
import { Stage } from "./OrderRow";
import { handoverMethods, sortOrders } from "./orderList";

export function CompletedBoard({
  rows,
  day,
  method,
}: {
  rows: OrderSummary[];
  day: string;
  method: string;
}) {
  const lanes = handoverMethods.filter(([key]) => !method || key === method);
  return (
    <div className="kanban completed-board">
      <div className="board-track" role="region" aria-label="Completed orders">
        {lanes.map(([key, label]) => {
          const cards = rows
            .filter((o) => o.fulfilment === key)
            .sort((a, b) => sortOrders(a, b, "fulfilmentDate", false));
          return (
            <section key={key} className="board-lane" aria-label={label}>
              <h2>
                <Stage stage={key} label={label} />
                <span>{cards.length}</span>
              </h2>
              <div className="lane-cards">
                {!cards.length && <p className="empty-lane">No orders</p>}
                {cards.map((order) => (
                  <article
                    key={order.id}
                    className="board-card"
                    aria-label={order.reference}
                  >
                    <CardDetails order={order} day={day} />
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
