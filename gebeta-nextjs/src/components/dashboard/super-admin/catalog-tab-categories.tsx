"use client";
import { useState } from "react";
import { Link } from "@/lib/navigation";
import { ArrowDown, ArrowRight, ArrowUp, Plus, Tag } from "lucide-react";
import type { DashboardData } from "@/services/dashboard/repository";
import { useDashboardMutation } from "../hooks";
import { ModalDialog } from "./controls";
import { EmptyState, InlineNotice, LoadingButton, SectionPanel, Status } from "./ui";

export function CatalogCategoriesTab({ data }: { data: DashboardData }) {
  const mutation = useDashboardMutation();
  const categories = (data.superAdmin?.categories ?? []).toSorted((a, b) => a.order - b.order);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const cuisines = [...new Set(data.vendors.map((v) => v.cuisineType || v.category))].toSorted();

  async function addCategory() {
    if (newName.trim().length < 2) return;
    await mutation.mutateAsync({
      resource: "categories",
      action: "create",
      name: newName.trim(),
      payload: { icon: "tag" },
    });
    setNewName("");
    setShowAdd(false);
  }

  return (
    <div className="gd-sa-page-stack">
      <InlineNotice tone="info">
        Global <strong>Categories &amp; Cuisines</strong> is the single authoritative source for shared classifications. Products &amp; Menus consumes these definitions directly.
      </InlineNotice>

      <SectionPanel
        title={`Global categories (${categories.length})`}
        description="Manage marketplace taxonomy, ordering, and active status."
        action={
          <div className="gd-sa-badge-row">
            <Link className="gd-secondary" to="/dashboard/categories">Full Categories page <ArrowRight size={13} /></Link>
            <button type="button" className="gd-primary" onClick={() => setShowAdd(true)}>
              <Plus size={14} aria-hidden="true" /> Add category
            </button>
          </div>
        }
      >
        <div className="gd-sa-doc-list">
          {categories.map((cat) => {
            const count = data.products.filter((p) => p.category.toLowerCase() === cat.name.toLowerCase()).length;
            return (
              <div className="gd-sa-doc-row" key={cat.id}>
                <div>
                  <div className="gd-sa-badge-row">
                    <Tag size={14} aria-hidden="true" />
                    <strong>{cat.name}</strong>
                    <Status domain="account" value={cat.active ? "active" : "inactive"} />
                  </div>
                  <small>{count} product(s) matched · Display order #{cat.order + 1}</small>
                </div>
                <div className="gd-sa-badge-row">
                  <button
                    type="button"
                    className="gd-secondary"
                    aria-label={`Move ${cat.name} up`}
                    onClick={() => void mutation.mutateAsync({ resource: "categories", action: "update", id: cat.id, value: "up" })}
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    className="gd-secondary"
                    aria-label={`Move ${cat.name} down`}
                    onClick={() => void mutation.mutateAsync({ resource: "categories", action: "update", id: cat.id, value: "down" })}
                  >
                    <ArrowDown size={13} />
                  </button>
                  <button
                    type="button"
                    className="gd-secondary"
                    onClick={() => void mutation.mutateAsync({ resource: "categories", action: "update", id: cat.id })}
                  >
                    {cat.active ? "Deactivate" : "Activate"}
                  </button>
                </div>
              </div>
            );
          })}
          {!categories.length && <EmptyState compact title="No categories configured" text="Add a global category to organize marketplace products." />}
        </div>
      </SectionPanel>

      <SectionPanel title={`Active cuisines (${cuisines.length})`} description="Derived from registered partner businesses.">
        <div className="gd-sa-cat-chips">
          {cuisines.map((cuisine) => (
            <span className="gd-sa-cat-chip" key={cuisine}>{cuisine}</span>
          ))}
        </div>
      </SectionPanel>

      {showAdd && (
        <ModalDialog
          title="Add global category"
          pending={mutation.isPending}
          onClose={() => setShowAdd(false)}
          footer={
            <>
              <button type="button" className="gd-secondary" onClick={() => setShowAdd(false)}>Cancel</button>
              <LoadingButton className="gd-primary" pending={mutation.isPending} onClick={() => void addCategory()}>Add category</LoadingButton>
            </>
          }
        >
          <div className="gd-sa-form-stack">
            <label>Category name *<input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Fast Food" /></label>
          </div>
        </ModalDialog>
      )}
    </div>
  );
}
