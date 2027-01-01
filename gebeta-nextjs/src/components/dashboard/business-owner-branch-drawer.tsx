"use client";
import { useState } from "react";
import { Link } from "@/lib/navigation";
import { X } from "lucide-react";
import { formatPrice, type BusinessBranch, type Product, type Vendor } from "@/lib/catalog";
import { displayOrderNumber } from "@/lib/order-status";
import type { DashboardData } from "@/services/dashboard/repository";
import { useDashboardMutation } from "./hooks";
import { Badge, Empty, OrderBadge } from "./shared";

type BranchTab =
  | "overview"
  | "info"
  | "hours"
  | "products"
  | "orders"
  | "performance"
  | "documents"
  | "history";

const BRANCH_TABS: Array<{ id: BranchTab; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "info", label: "Information" },
  { id: "hours", label: "Location & Hours" },
  { id: "products", label: "Products" },
  { id: "orders", label: "Orders" },
  { id: "performance", label: "Performance" },
  { id: "documents", label: "Documents" },
  { id: "history", label: "Activity" },
];

export function BranchDetailsDrawer({
  vendor,
  branch,
  data,
  isPrimaryBranch,
  onClose,
}: {
  vendor: Vendor;
  branch: BusinessBranch;
  data: DashboardData;
  isPrimaryBranch: boolean;
  onClose: () => void;
}) {
  const mutation = useDashboardMutation();
  const [tab, setTab] = useState<BranchTab>("overview");
  const [phone, setPhone] = useState(branch.phone);
  const [email, setEmail] = useState(branch.email ?? "");
  const [hours, setHours] = useState(branch.hours);
  const [holidaySchedule, setHolidaySchedule] = useState(branch.holidaySchedule ?? "");
  const [managerName, setManagerName] = useState(branch.managerName ?? "");
  const [prepMinutes, setPrepMinutes] = useState(String(branch.prepMinutes ?? 20));
  const [closureReason, setClosureReason] = useState("");
  const [locRequest, setLocRequest] = useState("");
  const [locReason, setLocReason] = useState("");
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [resubmitNote, setResubmitNote] = useState("");

  const branchOrders = data.orders.filter(
    (o) => o.shop_id === vendor.id && (o.branchId === branch.id || (!o.branchId && isPrimaryBranch)),
  );
  const delivered = branchOrders.filter((o) => o.status === "delivered");
  const revenue = delivered.reduce((sum, o) => sum + Math.max(0, o.subtotal - (o.discount ?? 0)), 0);
  const products = data.products.filter((p) => p.vendorId === vendor.id);
  const branchHistory = (vendor.activityHistory ?? []).filter(
    (e) => e.target === branch.name || e.target === branch.id,
  );
  const branchDocs = branch.documents ?? vendor.legalDocuments ?? [];

  function saveBranchInfo() {
    mutation.mutate({
      resource: "businesses",
      action: "update",
      id: vendor.id,
      value: "owner_branch_update",
      payload: {
        branchId: branch.id,
        phone,
        email,
        hours,
        managerName,
        holidaySchedule,
        prepMinutes: Number(prepMinutes) || 20,
      },
    });
  }

  function updateBranchProduct(product: Product, availability: string, clearPrice = false) {
    const draft = priceDrafts[product.id];
    mutation.mutate({
      resource: "businesses",
      action: "update",
      id: vendor.id,
      value: "owner_branch_product",
      payload: {
        branchId: branch.id,
        productId: product.id,
        availability,
        ...(clearPrice ? { clearPrice: true } : draft ? { price: Number(draft) } : {}),
      },
    });
  }

  return (
    <div className="gd-bb-modal-backdrop" role="dialog" aria-modal="true" aria-label={`${branch.name} workspace`}>
      <div className="gd-bb-drawer">
        <div className="gd-bb-drawer-head">
          <div>
            <small className="gd-eyebrow">{branch.code ?? "BRANCH"} · {branch.zone}</small>
            <h2>{branch.name}</h2>
          </div>
          <button type="button" className="gd-secondary" onClick={onClose} aria-label="Close branch workspace">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="gd-bb-drawer-body">
          <div className="gd-bb-pills">
            <Badge status={branch.accountStatus} />
            <Badge status={branch.verificationStatus ?? "pending"} />
            <Badge status={branch.operationalStatus} />
            {branch.creationMode && <Badge status={branch.creationMode === "direct" ? "direct" : "approval request"} />}
          </div>

          {branch.verificationStatus === "rejected" && (
            <div className="gd-bb-reject">
              <strong>Rejected by Gebeta:</strong> {branch.rejectionReason || "Review required details and resubmit."}
              <div className="gd-bb-form" style={{ marginTop: 8 }}>
                <input
                  value={resubmitNote}
                  onChange={(e) => setResubmitNote(e.target.value)}
                  placeholder="Explain what you fixed..."
                  aria-label="Resubmission note"
                />
                <button
                  type="button"
                  className="gd-primary"
                  onClick={() =>
                    mutation.mutate({
                      resource: "businesses",
                      action: "update",
                      id: vendor.id,
                      value: "owner_branch_resubmit",
                      payload: { branchId: branch.id, note: resubmitNote },
                    })
                  }
                >
                  Resubmit for review
                </button>
              </div>
            </div>
          )}

          <div className="gd-bb-tabs" role="tablist" aria-label="Branch workspace sections">
            {BRANCH_TABS.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
                {t.label}
              </button>
            ))}
          </div>

          {tab === "overview" && (
            <>
              <div className="gd-bb-grid-4">
                <div className="gd-bb-stat"><span>Orders</span><strong>{branchOrders.length}</strong></div>
                <div className="gd-bb-stat"><span>Delivered</span><strong>{delivered.length}</strong></div>
                <div className="gd-bb-stat"><span>Revenue</span><strong>{formatPrice(revenue)}</strong></div>
                <div className="gd-bb-stat"><span>Rating</span><strong>{vendor.rating.toFixed(1)} ★</strong></div>
              </div>
              <div className="gd-bb-meta-list">
                <div className="gd-bb-meta-row"><span>Address</span><strong>{branch.address}</strong></div>
                <div className="gd-bb-meta-row"><span>Hours</span><strong>{branch.hours}</strong></div>
                <div className="gd-bb-meta-row"><span>Phone</span><strong>{branch.phone}</strong></div>
                <div className="gd-bb-meta-row"><span>Prep time</span><strong>{branch.prepMinutes ?? 20} min</strong></div>
              </div>
              <div className="gd-bb-form">
                {branch.operationalStatus === "open" && (
                  <label className="gd-bb-field">
                    Temporary closure reason (optional)
                    <input value={closureReason} onChange={(e) => setClosureReason(e.target.value)} placeholder="e.g. Maintenance until 18:00" />
                  </label>
                )}
                <button
                  type="button"
                  className="gd-secondary"
                  onClick={() =>
                    mutation.mutate({
                      resource: "businesses",
                      action: "update",
                      id: vendor.id,
                      value: "owner_branch_toggle",
                      payload: { branchId: branch.id, reason: closureReason },
                    })
                  }
                >
                  {branch.operationalStatus === "open" ? "Temporarily close branch" : "Reopen branch"}
                </button>
                <p className="gd-bb-note">Only verified and active branches can reopen for customer orders.</p>
              </div>
            </>
          )}

          {tab === "info" && (
            <div className="gd-bb-form">
              <div className="gd-bb-form-grid">
                <label className="gd-bb-field">Phone<input value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
                <label className="gd-bb-field">Email (optional)<input value={email} onChange={(e) => setEmail(e.target.value)} /></label>
                <label className="gd-bb-field">Contact person<input value={managerName} onChange={(e) => setManagerName(e.target.value)} /></label>
                <label className="gd-bb-field">Default prep time (min)<input type="number" value={prepMinutes} onChange={(e) => setPrepMinutes(e.target.value)} /></label>
              </div>
              <button type="button" className="gd-primary" onClick={saveBranchInfo}>Save permitted branch info</button>
              <p className="gd-bb-note">One primary Business Owner account manages all branches; no separate branch manager login is created.</p>
            </div>
          )}

          {tab === "hours" && (
            <div className="gd-bb-form">
              <div className="gd-bb-meta-list">
                <div className="gd-bb-meta-row"><span>Verified address</span><strong>{branch.address}, {branch.city}</strong></div>
                <div className="gd-bb-meta-row"><span>Zone</span><strong>{branch.zone}</strong></div>
                <div className="gd-bb-meta-row">
                  <span>GPS coordinates</span>
                  <strong>{branch.coordinates ? `${branch.coordinates.lat.toFixed(4)}, ${branch.coordinates.lng.toFixed(4)}` : "Pending GPS pin"}</strong>
                </div>
              </div>
              <label className="gd-bb-field">Opening hours<input value={hours} onChange={(e) => setHours(e.target.value)} placeholder="08:00–22:00" /></label>
              <label className="gd-bb-field">Holiday / special schedule<input value={holidaySchedule} onChange={(e) => setHolidaySchedule(e.target.value)} placeholder="e.g. Closed on Meskel morning" /></label>
              <button type="button" className="gd-primary" onClick={saveBranchInfo}>Update hours</button>
              <hr style={{ border: 0, borderTop: "1px solid var(--gd-line)" }} />
              <label className="gd-bb-field">Request location / address change (Gebeta approval)<input value={locRequest} onChange={(e) => setLocRequest(e.target.value)} placeholder="New address or GPS coordinates" /></label>
              <label className="gd-bb-field">Reason<input value={locReason} onChange={(e) => setLocReason(e.target.value)} placeholder="e.g. Relocated across the street" /></label>
              <button
                type="button"
                className="gd-secondary"
                onClick={() =>
                  mutation.mutate({
                    resource: "businesses",
                    action: "update",
                    id: vendor.id,
                    value: "owner_change_request",
                    payload: { field: "branch location", branchId: branch.id, requestedValue: locRequest, reason: locReason },
                  })
                }
              >
                Submit location change request
              </button>
            </div>
          )}

          {tab === "products" && (
            <div className="gd-bb-stack">
              <p className="gd-bb-note">Adjust branch-level availability and permitted price overrides. Global product creation and publishing remain Gebeta admin-controlled.</p>
              <div className="gd-bb-table-wrap">
                <table className="gd-bb-table">
                  <thead><tr><th>Product</th><th>Global price</th><th>Branch override</th><th>Availability</th><th /></tr></thead>
                  <tbody>
                    {products.map((product) => {
                      const scoped = product.branchSettings?.[branch.id];
                      const avail = scoped?.availability ?? product.branchAvailability?.[branch.id] ?? (product.available === false ? "unavailable" : "available");
                      const draft = priceDrafts[product.id] ?? (scoped?.price !== undefined ? String(scoped.price) : "");
                      return (
                        <tr key={product.id}>
                          <td><strong>{product.name}</strong></td>
                          <td>{formatPrice(product.price)}</td>
                          <td>
                            <input
                              style={{ width: 92, minHeight: 32, padding: "2px 6px", borderRadius: 8, border: "1px solid var(--gd-line)", background: "var(--gd-bg)", color: "var(--gd-ink)" }}
                              type="number"
                              value={draft}
                              placeholder="Global"
                              onChange={(e) => setPriceDrafts((prev) => ({ ...prev, [product.id]: e.target.value }))}
                              aria-label={`${product.name} price override`}
                            />
                          </td>
                          <td><Badge status={avail} /></td>
                          <td>
                            <div className="gd-bb-card-actions">
                              <button type="button" className="gd-secondary" onClick={() => updateBranchProduct(product, avail === "available" ? "unavailable" : "available")}>
                                {avail === "available" ? "Pause" : "Enable"}
                              </button>
                              <button type="button" className="gd-secondary" onClick={() => updateBranchProduct(product, avail)}>
                                Save price
                              </button>
                              {scoped?.price !== undefined && (
                                <button type="button" className="gd-secondary" onClick={() => updateBranchProduct(product, avail, true)}>
                                  Reset
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "orders" && (
            branchOrders.length ? (
              <div className="gd-bb-table-wrap">
                <table className="gd-bb-table">
                  <thead><tr><th>Order</th><th>Amount</th><th>Status</th><th /></tr></thead>
                  <tbody>
                    {branchOrders.slice(0, 20).map((o) => (
                      <tr key={o.id}>
                        <td><strong>{displayOrderNumber(o)}</strong></td>
                        <td>{formatPrice(o.subtotal)}</td>
                        <td><OrderBadge order={o} /></td>
                        <td><Link to="/dashboard/orders/$id" params={{ id: o.id }}>Open</Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <Empty text="No orders recorded for this branch yet." />
          )}

          {tab === "performance" && (
            <div className="gd-bb-grid-2">
              <div className="gd-bb-stat"><span>Completion rate</span><strong>{branchOrders.length ? `${Math.round((delivered.length / branchOrders.length) * 100)}%` : "0%"}</strong></div>
              <div className="gd-bb-stat"><span>Cancelled</span><strong>{branchOrders.filter((o) => o.status === "cancelled").length}</strong></div>
              <div className="gd-bb-stat"><span>Average order value</span><strong>{formatPrice(delivered.length ? Math.round(revenue / delivered.length) : 0)}</strong></div>
              <div className="gd-bb-stat"><span>Assigned products</span><strong>{products.length}</strong></div>
            </div>
          )}

          {tab === "documents" && (
            branchDocs.length ? (
              <div className="gd-bb-meta-list">
                {branchDocs.map((doc) => (
                  <div className="gd-bb-meta-row" key={doc.id}>
                    <span>{doc.label} (v{doc.version})</span>
                    <Badge status={doc.status} />
                  </div>
                ))}
              </div>
            ) : <Empty text="No branch-specific documents submitted yet." />
          )}

          {tab === "history" && (
            branchHistory.length ? (
              <div className="gd-bb-meta-list">
                {branchHistory.map((e) => (
                  <div className="gd-bb-meta-row" key={e.id}>
                    <span>{e.action}{e.reason ? ` · ${e.reason}` : ""}</span>
                    <strong>{new Date(e.timestamp).toLocaleDateString()}</strong>
                  </div>
                ))}
              </div>
            ) : <Empty text="No branch activity recorded yet." />
          )}
        </div>
      </div>
    </div>
  );
}
