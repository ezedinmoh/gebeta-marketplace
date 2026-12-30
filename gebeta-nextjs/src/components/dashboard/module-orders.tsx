import { useState } from "react";
import { OrderList, Panel } from "./shared";
import type { OrderResource, ResourceViewProps } from "./module-props";

export function OrdersResource({
  data,
  resource,
  match,
  matchesStatus,
}: ResourceViewProps & { resource: OrderResource }) {
  const [visibleCount, setVisibleCount] = useState(12);
  const orders = data.orders.filter(
    (order) =>
      (resource !== "history" || order.status === "delivered") &&
      matchesStatus(order.status) &&
      match(
        order.id,
        data.vendors.find((vendor) => vendor.id === order.shop_id)?.name,
        order.checkout?.name,
      ),
  );
  const visibleOrders = orders.slice(0, visibleCount);
  const title =
    resource === "history"
      ? "Completed deliveries"
      : resource === "deliveries"
        ? "My deliveries"
        : "Orders";

  return (
    <Panel title={title} action={<span className="gd-panel-count">{orders.length} total</span>}>
      <OrderList data={data} orders={visibleOrders} />
      {orders.length > 0 && (
        <div className="gd-list-footer">
          <span>
            Showing {visibleOrders.length} of {orders.length}
          </span>
          {visibleOrders.length < orders.length && (
            <button
              className="gd-secondary"
              onClick={() => setVisibleCount((current) => current + 24)}
            >
              Load more
            </button>
          )}
        </div>
      )}
    </Panel>
  );
}
