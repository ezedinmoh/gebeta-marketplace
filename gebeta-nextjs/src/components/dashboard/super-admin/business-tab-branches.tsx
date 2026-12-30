import { useMemo, useState } from "react";
import { Building2, MapPin, Plus } from "lucide-react";
import type { BusinessBranch, Product, Vendor } from "@/lib/catalog";
import {
  getEffectiveBranches,
  getProductAvailabilityForBranch,
} from "@/services/dashboard/business-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import { useDashboardMutation } from "../hooks";
import { ModalDialog } from "./controls";
import { EmptyState, InlineNotice, LoadingButton, SectionPanel, Status } from "./ui";

export function BusinessBranchesTab({
  vendor,
  data,
}: {
  vendor: Vendor;
  data: DashboardData;
}) {
  const mutation = useDashboardMutation();
  const branches = useMemo(() => getEffectiveBranches(vendor), [vendor]);
  const products = useMemo(
    () => data.products.filter((p) => p.vendorId === vendor.id),
    [data.products, vendor.id],
  );
  const [editing, setEditing] = useState<{ open: boolean; branch?: BusinessBranch }>({ open: false });

  async function toggleBranchOp(branch: BusinessBranch) {
    const next = branch.operationalStatus === "open" ? "closed" : "open";
    await mutation.mutateAsync({
      resource: "businesses",
      action: "update",
      id: vendor.id,
      value: "branch_status",
      payload: { branchId: branch.id, mode: "operational", operationalStatus: next },
    });
  }

  async function toggleBranchAccount(branch: BusinessBranch) {
    await mutation.mutateAsync({
      resource: "businesses",
      action: "update",
      id: vendor.id,
      value: "branch_status",
      payload: { branchId: branch.id, mode: "toggle_account" },
    });
  }

  async function setBranchProduct(product: Product, branchId: string, state: "available" | "unavailable" | "out_of_stock") {
    await mutation.mutateAsync({
      resource: "businesses",
      action: "update",
      id: vendor.id,
      value: "product_branch_availability",
      payload: { productId: product.id, branchId, state },
    });
  }

  const activeCount = branches.filter((b) => b.accountStatus === "active").length;
  const openCount = branches.filter((b) => b.operationalStatus === "open" && b.accountStatus === "active").length;

  return (
    <div className="gd-sa-page-stack">
      <div className="gd-sa-mini-grid">
        <div className="gd-sa-mini-stat"><span>Total branches</span><strong>{branches.length}</strong></div>
        <div className="gd-sa-mini-stat"><span>Active branches</span><strong>{activeCount}</strong></div>
        <div className="gd-sa-mini-stat"><span>Open now</span><strong>{openCount}</strong></div>
        <div className="gd-sa-mini-stat"><span>Inherited commission</span><strong>{data.platformSettings?.commission ?? 10}% (global)</strong></div>
      </div>

      <InlineNotice tone="info">
        Owner information, category, and the global commission rate belong to the parent business and are not duplicated per branch.
      </InlineNotice>

      <SectionPanel
        title="Branches directory"
        description="Manage physical operating locations, contacts, hours, and operational availability."
        action={
          <button type="button" className="gd-primary" onClick={() => setEditing({ open: true })}>
            <Plus size={14} aria-hidden="true" /> Add branch
          </button>
        }
      >
        <div className="gd-sa-doc-list">
          {branches.map((branch) => {
            const branchOrders = data.orders.filter(
              (o) => o.shop_id === vendor.id && o.zone.toLowerCase() === branch.zone.toLowerCase(),
            ).length;
            return (
              <div className="gd-sa-doc-row" key={branch.id}>
                <div>
                  <div className="gd-sa-badge-row">
                    <Building2 size={15} aria-hidden="true" />
                    <strong>{branch.name}</strong>
                    <span className="gd-sa-biz-id">{branch.id}</span>
                    <Status domain="account" value={branch.accountStatus} />
                    <Status domain="content" value={branch.operationalStatus} />
                  </div>
                  <small>
                    <MapPin size={12} aria-hidden="true" /> {branch.address} ({branch.zone}, {branch.city}) ·{" "}
                    {branch.phone} · {branch.hours} · Prep {branch.prepMinutes ?? 20}m · {branchOrders} zone orders
                    {branch.managerName ? ` · Manager: ${branch.managerName}` : ""}
                  </small>
                </div>
                <div className="gd-sa-badge-row">
                  <button type="button" className="gd-secondary" onClick={() => setEditing({ open: true, branch })}>
                    Edit
                  </button>
                  <button type="button" className="gd-secondary" disabled={mutation.isPending} onClick={() => void toggleBranchOp(branch)}>
                    {branch.operationalStatus === "open" ? "Close" : "Open"}
                  </button>
                  <button type="button" className="gd-sa-danger" disabled={mutation.isPending} onClick={() => void toggleBranchAccount(branch)}>
                    {branch.accountStatus === "active" ? "Deactivate" : "Activate"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </SectionPanel>

      {/* Per-branch product availability matrix */}
      <SectionPanel
        title="Per-branch product availability"
        description="Changing a product at one branch never forces it unavailable across other branches."
      >
        {products.length ? (
          <div className="gd-sa-table-wrap">
            <table className="gd-sa-matrix-table">
              <thead>
                <tr>
                  <th>Product</th>
                  {branches.map((b) => (
                    <th key={b.id}>{b.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {products.slice(0, 15).map((product) => (
                  <tr key={product.id}>
                    <td>
                      <strong>{product.name}</strong>
                      <small>{product.category}</small>
                    </td>
                    {branches.map((b) => {
                      const state = getProductAvailabilityForBranch(product, b.id);
                      return (
                        <td key={b.id}>
                          <select
                            aria-label={`${product.name} availability at ${b.name}`}
                            value={state}
                            onChange={(e) => {
                              const next = e.target.value;
                              if (next === "available" || next === "unavailable" || next === "out_of_stock") {
                                void setBranchProduct(product, b.id, next);
                              }
                            }}
                          >
                            <option value="available">Available</option>
                            <option value="unavailable">Unavailable</option>
                            <option value="out_of_stock">Out of stock</option>
                          </select>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState compact title="No catalog products yet" text="Add products in the Products & Menu tab to manage branch availability." />
        )}
      </SectionPanel>

      {editing.open && (
        <BranchEditorDialog
          vendor={vendor}
          zones={data.zones.map((z) => z.name)}
          {...(editing.branch ? { branch: editing.branch } : {})}
          onClose={() => setEditing({ open: false })}
        />
      )}
    </div>
  );
}

function BranchEditorDialog({
  vendor,
  branch,
  zones,
  onClose,
}: {
  vendor: Vendor;
  branch?: BusinessBranch;
  zones: string[];
  onClose: () => void;
}) {
  const mutation = useDashboardMutation();
  const [name, setName] = useState(branch?.name ?? "");
  const [address, setAddress] = useState(branch?.address ?? "");
  const [city, setCity] = useState(branch?.city ?? vendor.city ?? "Addis Ababa");
  const [zone, setZone] = useState(branch?.zone ?? zones[0] ?? "Bole");
  const [phone, setPhone] = useState(branch?.phone ?? vendor.phone ?? "");
  const [managerName, setManagerName] = useState(branch?.managerName ?? "");
  const [hours, setHours] = useState(branch?.hours ?? vendor.hours);
  const [prepMinutes, setPrepMinutes] = useState(String(branch?.prepMinutes ?? vendor.prepMinutes ?? 20));
  const [operationalStatus, setOperationalStatus] = useState<"open" | "closed" | "unavailable">(
    branch?.operationalStatus ?? "closed",
  );
  const [error, setError] = useState("");

  async function save() {
    if (name.trim().length < 2) {
      setError("Enter a branch name.");
      return;
    }
    try {
      await mutation.mutateAsync({
        resource: "businesses",
        action: "update",
        id: vendor.id,
        value: "branch_save",
        name: name.trim(),
        payload: {
          ...(branch ? { branchId: branch.id } : {}),
          address: address.trim() || `${zone}, ${city}`,
          city: city.trim(),
          zone,
          phone: phone.trim(),
          managerName: managerName.trim(),
          hours: hours.trim(),
          prepMinutes: Number(prepMinutes) || 20,
          operationalStatus,
        },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save branch.");
    }
  }

  return (
    <ModalDialog
      title={branch ? `Edit branch · ${branch.name}` : `Add branch · ${vendor.name}`}
      description="Branches inherit owner details, legal category, and the global platform commission rate."
      pending={mutation.isPending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" onClick={onClose}>Cancel</button>
          <LoadingButton className="gd-primary" pending={mutation.isPending} onClick={() => void save()}>
            {branch ? "Save branch" : "Create branch"}
          </LoadingButton>
        </>
      }
    >
      <div className="gd-sa-form-grid">
        {error && <div className="gd-sa-span-2"><InlineNotice tone="danger">{error}</InlineNotice></div>}
        <label className="gd-sa-span-2">Branch name *<input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Kombolcha Branch" /></label>
        <label>City<input value={city} onChange={(e) => setCity(e.target.value)} /></label>
        <label>Zone
          <select value={zone} onChange={(e) => setZone(e.target.value)}>
            {(zones.length ? zones : ["Bole", "Kazanchis", "Piassa", "CMC"]).map((z) => (
              <option key={z} value={z}>{z}</option>
            ))}
          </select>
        </label>
        <label className="gd-sa-span-2">Address<input value={address} onChange={(e) => setAddress(e.target.value)} /></label>
        <label>Phone<input value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
        <label>Branch manager<input value={managerName} onChange={(e) => setManagerName(e.target.value)} placeholder="Optional contact name" /></label>
        <label>Hours<input value={hours} onChange={(e) => setHours(e.target.value)} /></label>
        <label>Prep time (min)<input type="number" min={5} value={prepMinutes} onChange={(e) => setPrepMinutes(e.target.value)} /></label>
        <label className="gd-sa-span-2">Operational status
          <select
            value={operationalStatus}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "open" || v === "closed" || v === "unavailable") setOperationalStatus(v);
            }}
          >
            <option value="open">Open</option>
            <option value="closed">Closed</option>
            <option value="unavailable">Temporarily unavailable</option>
          </select>
        </label>
      </div>
    </ModalDialog>
  );
}
