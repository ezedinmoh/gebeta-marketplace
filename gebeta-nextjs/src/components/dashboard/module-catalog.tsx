"use client";
import { Link } from "@/lib/navigation";
import { ChevronRight } from "lucide-react";
import { formatPrice } from "@/lib/catalog";
import { can } from "@/services/dashboard/policy";
import { Badge, DemoBadge, Empty, Panel } from "./shared";
import { useDashboardMutation } from "./hooks";
import type { ResourceViewProps } from "./module-props";

export function BusinessesResource({
  data,
  role,
  section,
  match,
  matchesStatus,
}: ResourceViewProps & { section?: string }) {
  const mutation = useDashboardMutation();
  const vendors = data.vendors.filter(
    (vendor) =>
      matchesStatus(vendor.status ?? "active") &&
      match(vendor.name, vendor.location, vendor.category),
  );

  return (
    <>
      <div className="gd-module-tabs">
        <Link className={section !== "applications" ? "active" : ""} to="/dashboard/businesses">
          Businesses
        </Link>
        <Link
          className={section === "applications" ? "active" : ""}
          to="/dashboard/businesses/applications"
        >
          Applications ({data.sellerApplications.length})
        </Link>
      </div>
      {section === "applications" ? (
        <Panel title="Seller applications">
          {data.sellerApplications.length ? (
            data.sellerApplications.map((application) => (
              <div className="gd-record-row" key={application.id}>
                <strong>{application.business}</strong>
                <span>
                  {application.contact} · {application.location}
                </span>
                <Badge status={application.status ?? "pending"} />
              </div>
            ))
          ) : (
            <Empty text="New seller applications from the marketplace will appear here." />
          )}
        </Panel>
      ) : vendors.length ? (
        <div className="gd-business-grid">
          {vendors.map((vendor) => (
            <article className="gd-business-card" key={vendor.id}>
              <Link to="/dashboard/businesses/$id" params={{ id: vendor.id }}>
                <img src={vendor.cover} alt={vendor.name} loading="lazy" />
                <div>
                  <div className="gd-card-heading">
                    <h2>{vendor.name}</h2>
                    <Badge status={vendor.status ?? "active"} />
                  </div>
                  <p>{vendor.category}</p>
                  <small>{vendor.location}</small>
                  <div className="gd-card-meta">
                    <span>
                      ★ {vendor.rating} ·{" "}
                      {data.orders.filter((order) => order.shop_id === vendor.id).length} orders
                    </span>
                    <ChevronRight size={17} />
                  </div>
                </div>
              </Link>
              {can(role, "update", "businesses") && (
                <div className="gd-card-actions">
                  <button
                    className="gd-secondary"
                    onClick={() =>
                      mutation.mutate({
                        resource: "businesses",
                        action: "update",
                        id: vendor.id,
                        value: "open",
                      })
                    }
                  >
                    {vendor.isOpen ? "Close shop" : "Open shop"}
                  </button>
                  {role === "super_admin" && (
                    <button
                      className="gd-text-btn"
                      onClick={() =>
                        mutation.mutate({
                          resource: "businesses",
                          action: "update",
                          id: vendor.id,
                        })
                      }
                    >
                      {vendor.status === "suspended" ? "Activate" : "Suspend"}
                    </button>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <Empty text="No businesses match this search or status." />
      )}
    </>
  );
}

export function ProductsResource({ data, role, match, matchesStatus }: ResourceViewProps) {
  const mutation = useDashboardMutation();
  const products = data.products.filter(
    (product) =>
      matchesStatus(product.available ? "available" : "hidden") &&
      match(product.name, product.category),
  );

  if (!products.length) return <Empty text="No products match this search or status." />;

  return (
    <div className="gd-product-grid">
      {products.map((product) => (
        <article className="gd-product-card" key={product.id}>
          <Link to="/dashboard/products/$id" params={{ id: product.id }}>
            <img src={product.image} alt={product.name} loading="lazy" />
            <div>
              <h2>{product.name}</h2>
              <p>
                {data.vendors.find((vendor) => vendor.id === product.vendorId)?.name} ·{" "}
                {product.category}
              </p>
              <strong>{formatPrice(product.price)}</strong>
              <Badge status={product.available ? "Available" : "Hidden"} />
            </div>
          </Link>
          {can(role, "update", "products") && (
            <button
              className="gd-secondary"
              onClick={() =>
                mutation.mutate({ resource: "products", action: "update", id: product.id })
              }
            >
              {product.available ? "Hide product" : "Make available"}
            </button>
          )}
        </article>
      ))}
    </div>
  );
}

export function PeopleResource({
  data,
  role,
  resource,
  match,
  matchesStatus,
}: ResourceViewProps & { resource: "customers" | "team" }) {
  const mutation = useDashboardMutation();
  const accounts = data.accounts.filter(
    (account) =>
      (resource === "customers"
        ? account.roles.includes("customer")
        : account.roles.some((accountRole) => accountRole !== "customer")) &&
      match(account.name, account.email) &&
      matchesStatus(account.status ?? "active"),
  );

  return (
    <Panel
      title={resource === "customers" ? "Customer accounts" : "Team members"}
      action={<span className="gd-panel-count">{accounts.length} total</span>}
    >
      {accounts.length ? (
        accounts.map((account) => (
          <div className="gd-person-row" key={account.id}>
            <Link to="/dashboard/customers/$id" params={{ id: account.id }}>
              <span className="gd-avatar">
                {account.name
                  .split(" ")
                  .map((name) => name[0])
                  .slice(0, 2)
                  .join("")}
              </span>
              <div>
                <strong>{account.name}</strong>
                <small>
                  {account.email || "Customer of your business"} ·{" "}
                  {account.roles.filter((accountRole) => accountRole !== "customer").join(", ") ||
                    "Customer"}
                </small>
              </div>
            </Link>
            <Badge status={account.status ?? "active"} />
            {can(role, "update", resource) && account.id !== data.account.id && (
              <button
                className="gd-text-btn"
                onClick={() => mutation.mutate({ resource, action: "update", id: account.id })}
              >
                {account.status === "suspended" ? "Activate" : "Suspend"}
              </button>
            )}
          </div>
        ))
      ) : (
        <Empty text="No people match this search or status." />
      )}
      {resource === "team" && <DemoBadge />}
    </Panel>
  );
}
