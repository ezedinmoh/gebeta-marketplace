import { ArrowDownToLine, Bell, Check, ShoppingBag, Wallet } from "lucide-react";
import { formatPrice } from "@/lib/catalog";
import { displayOrderNumber } from "@/lib/order-status";
import { Panel, Stat } from "./shared";
import { RevenueChart, StatusChart } from "./charts";
import type { ResourceViewProps } from "./module-props";

function escapeCsv(value: string | number | boolean): string {
  return `"${String(value).replaceAll('"', '""')}"`;
}

export function ReportsResource({ data, role }: ResourceViewProps) {
  const orderPath = role === "delivery" ? "/dashboard/deliveries" : "/dashboard/orders";
  const revenuePath = role === "delivery" ? "/dashboard/earnings" : "/dashboard/finance";
  const completedRevenue = data.orders
    .filter((order) => order.status === "delivered")
    .reduce((sum, order) => sum + order.subtotal, 0);

  function exportCsv() {
    const lines = [
      ["Order", "Business", "Status", "Subtotal ETB", "Demo"].map(escapeCsv).join(","),
      ...data.orders.map((order) =>
        [
          displayOrderNumber(order),
          data.vendors.find((vendor) => vendor.id === order.shop_id)?.name ?? order.shop_id,
          order.status,
          order.subtotal,
          Boolean(order.demo),
        ]
          .map(escapeCsv)
          .join(","),
      ),
    ];
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "gebeta-report.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <div className="gd-report-actions">
        <button className="gd-secondary" onClick={exportCsv}>
          <ArrowDownToLine size={16} />
          Export CSV
        </button>
      </div>
      <div className="gd-stats">
        <Stat
          label="Completed revenue"
          value={formatPrice(completedRevenue)}
          icon={Wallet}
          tone="green"
          to={revenuePath}
        />
        <Stat
          label="Total orders"
          value={String(data.orders.length)}
          icon={ShoppingBag}
          to={orderPath}
        />
        <Stat
          label="Completion rate"
          value={`${
            data.orders.length
              ? Math.round(
                  (data.orders.filter((order) => order.status === "delivered").length /
                    data.orders.length) *
                    100,
                )
              : 0
          }%`}
          icon={Check}
          tone="blue"
          to={orderPath}
        />
        <Stat
          label="Issues"
          value={String(data.orders.filter((order) => order.issue).length)}
          icon={Bell}
          tone="red"
          to={orderPath}
        />
      </div>
      <div className="gd-widget-grid">
        <RevenueChart
          data={data}
          title={role === "delivery" ? "Assignment value" : "Sales by period"}
        />
        <StatusChart data={data} />
      </div>
      <Panel title="Business performance">
        {data.vendors.length ? (
          data.vendors.map((vendor) => (
            <div className="gd-record-row" key={vendor.id}>
              <strong>{vendor.name}</strong>
              <span>
                {data.orders.filter((order) => order.shop_id === vendor.id).length} orders
              </span>
              <b>
                {formatPrice(
                  data.orders
                    .filter((order) => order.shop_id === vendor.id)
                    .reduce((sum, order) => sum + order.subtotal, 0),
                )}
              </b>
            </div>
          ))
        ) : (
          <p className="gd-muted">No business performance is available for this role.</p>
        )}
      </Panel>
    </>
  );
}
