import { useMemo, useState } from "react";
import { Copy, Layers, Plus, Sparkles, Trash2 } from "lucide-react";
import { getEffectiveCollections, getEffectiveMenus } from "@/services/dashboard/catalog-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import type { BusinessMenu, CatalogCollection } from "@/services/dashboard/types";
import { useDashboardMutation } from "../hooks";
import { ModalDialog } from "./controls";
import { EmptyState, InlineNotice, LoadingButton, SectionPanel, Status } from "./ui";

export function CatalogMenusTab({ data }: { data: DashboardData }) {
  const mutation = useDashboardMutation();
  const menus = useMemo(
    () => getEffectiveMenus(data.superAdmin?.menus, data.vendors, data.products),
    [data.superAdmin?.menus, data.vendors, data.products],
  );
  const collections = useMemo(
    () => getEffectiveCollections(data.superAdmin?.collections, data.products),
    [data.superAdmin?.collections, data.products],
  );
  const [editMenu, setEditMenu] = useState<{ open: boolean; menu?: BusinessMenu }>({ open: false });
  const [editCol, setEditCol] = useState<{ open: boolean; col?: CatalogCollection }>({ open: false });

  return (
    <div className="gd-sa-page-stack">
      <InlineNotice tone="info">
        Gebeta manages <strong>shared global menus</strong> spanning multiple businesses. Only published, available items from active verified businesses appear in customer storefronts.
      </InlineNotice>

      <SectionPanel
        title={`Global shared menus (${menus.length})`}
        description="Organize platform-wide menus and assign eligible products across businesses."
        action={
          <button type="button" className="gd-primary" onClick={() => setEditMenu({ open: true })}>
            <Plus size={14} aria-hidden="true" /> Create menu
          </button>
        }
      >
        <div className="gd-sa-doc-list">
          {menus.map((menu) => {
            const vendor = menu.businessId ? data.vendors.find((v) => v.id === menu.businessId) : undefined;
            const productCount = menu.categories.reduce((s, c) => s + c.productIds.length, 0);
            const scopeLabel = menu.scope === "business" && vendor ? vendor.name : "Global (multi-business)";
            return (
              <div className="gd-sa-doc-row" key={menu.id}>
                <div>
                  <div className="gd-sa-badge-row">
                    <Layers size={15} aria-hidden="true" />
                    <strong>{menu.name}</strong>
                    <Status domain="content" value={menu.status} />
                  </div>
                  <small>
                    {scopeLabel} · {menu.branchIds.length} branch(es) · {menu.categories.length} category/ies · {productCount} product(s)
                    {menu.schedule ? ` · ${menu.schedule}` : ""}
                  </small>
                </div>
                <div className="gd-sa-badge-row">
                  <button type="button" className="gd-secondary" onClick={() => setEditMenu({ open: true, menu })}>Edit</button>
                  <button
                    type="button"
                    className="gd-secondary"
                    disabled={mutation.isPending}
                    onClick={() => void mutation.mutateAsync({ resource: "products", action: "update", id: menu.id, value: "menu_duplicate" })}
                  >
                    <Copy size={13} aria-hidden="true" /> Duplicate
                  </button>
                  <button
                    type="button"
                    className="gd-sa-danger"
                    disabled={mutation.isPending}
                    onClick={() => void mutation.mutateAsync({ resource: "products", action: "update", id: menu.id, value: "menu_delete" })}
                  >
                    <Trash2 size={13} aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
          {!menus.length && <EmptyState compact title="No menus" text="Create a business menu to organize products." />}
        </div>
      </SectionPanel>

      <SectionPanel
        title={`Promotional collections (${collections.length})`}
        description="Global and business collections such as Best Sellers, New Arrivals, and Special Offers."
        action={
          <button type="button" className="gd-secondary" onClick={() => setEditCol({ open: true })}>
            <Plus size={14} aria-hidden="true" /> New collection
          </button>
        }
      >
        <div className="gd-sa-grid-2">
          {collections.map((col) => (
            <div className="gd-sa-doc-row" key={col.id}>
              <div>
                <div className="gd-sa-badge-row">
                  <Sparkles size={14} aria-hidden="true" />
                  <strong>{col.name}</strong>
                  <Status domain="content" value={col.status === "active" ? "published" : "hidden"} />
                  <small>{col.scope}</small>
                </div>
                <small>{col.description || "Curated product collection"} · {col.productIds.length} product(s)</small>
              </div>
              <button type="button" className="gd-secondary" onClick={() => setEditCol({ open: true, col })}>Edit</button>
            </div>
          ))}
        </div>
      </SectionPanel>

      {editMenu.open && (
        <MenuEditorModal
          data={data}
          {...(editMenu.menu ? { menu: editMenu.menu } : {})}
          onClose={() => setEditMenu({ open: false })}
        />
      )}
      {editCol.open && (
        <CollectionEditorModal
          {...(editCol.col ? { col: editCol.col } : {})}
          onClose={() => setEditCol({ open: false })}
        />
      )}
    </div>
  );
}

function MenuEditorModal({ data, menu, onClose }: { data: DashboardData; menu?: BusinessMenu; onClose: () => void }) {
  const mutation = useDashboardMutation();
  const [name, setName] = useState(menu?.name ?? "");
  const [scope, setScope] = useState<"global" | "business">(menu?.scope ?? "global");
  const [businessId, setBusinessId] = useState(menu?.businessId ?? data.vendors[0]?.id ?? "");
  const [schedule, setSchedule] = useState(menu?.schedule ?? "08:00–22:00");
  const [status, setStatus] = useState<"draft" | "published" | "hidden">(menu?.status ?? "published");
  const [productIds, setProductIds] = useState<string[]>(
    () => menu?.categories.flatMap((c) => c.productIds) ?? [],
  );

  function toggleProduct(id: string) {
    setProductIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function save() {
    if (name.trim().length < 2) return;
    await mutation.mutateAsync({
      resource: "products",
      action: "update",
      value: "menu_save",
      name: name.trim(),
      payload: {
        ...(menu ? { menuId: menu.id } : {}),
        scope,
        ...(scope === "business" ? { businessId } : {}),
        schedule,
        status,
        productIds: productIds.join(","),
      },
    });
    onClose();
  }

  return (
    <ModalDialog
      title={menu ? `Edit menu · ${menu.name}` : "Create global shared menu"}
      size="wide"
      pending={mutation.isPending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" onClick={onClose}>Cancel</button>
          <LoadingButton className="gd-primary" pending={mutation.isPending} onClick={() => void save()}>Save menu</LoadingButton>
        </>
      }
    >
      <div className="gd-sa-form-stack">
        <label>Menu name *<input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>Scope
          <select value={scope} onChange={(e) => setScope(e.target.value === "business" ? "business" : "global")}>
            <option value="global">Global shared menu (across businesses)</option>
            <option value="business">Single business menu</option>
          </select>
        </label>
        {scope === "business" && (
          <label>Business
            <select value={businessId} onChange={(e) => setBusinessId(e.target.value)}>
              {data.vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          </label>
        )}
        <label>Schedule<input value={schedule} onChange={(e) => setSchedule(e.target.value)} placeholder="e.g. 08:00–22:00" /></label>
        <label>Publication status
          <select
            value={status}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "draft" || v === "published" || v === "hidden") setStatus(v);
            }}
          >
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="hidden">Hidden</option>
          </select>
        </label>
        <div>
          <small className="gd-sa-field-label">Assign products across businesses ({productIds.length} selected)</small>
          <div className="gd-sa-doc-list gd-sa-spacer-xs" style={{ maxHeight: 190, overflowY: "auto" }}>
            {data.products.slice(0, 20).map((p) => {
              const vName = data.vendors.find((v) => v.id === p.vendorId)?.name ?? p.vendorId;
              return (
                <label className="gd-sa-check-row" key={p.id}>
                  <input type="checkbox" checked={productIds.includes(p.id)} onChange={() => toggleProduct(p.id)} />
                  <span>{p.name} <small>({vName})</small></span>
                </label>
              );
            })}
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}

function CollectionEditorModal({ col, onClose }: { col?: CatalogCollection; onClose: () => void }) {
  const mutation = useDashboardMutation();
  const [name, setName] = useState(col?.name ?? "");
  const [scope, setScope] = useState<"global" | "business">(col?.scope ?? "global");
  const [description, setDescription] = useState(col?.description ?? "");
  const [status, setStatus] = useState<"active" | "hidden">(col?.status ?? "active");

  async function save() {
    if (name.trim().length < 2) return;
    await mutation.mutateAsync({
      resource: "products",
      action: "update",
      value: "collection_save",
      name: name.trim(),
      message: description.trim(),
      payload: { ...(col ? { collectionId: col.id } : {}), scope, status },
    });
    onClose();
  }

  return (
    <ModalDialog
      title={col ? `Edit collection · ${col.name}` : "New promotional collection"}
      pending={mutation.isPending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" onClick={onClose}>Cancel</button>
          <LoadingButton className="gd-primary" pending={mutation.isPending} onClick={() => void save()}>Save collection</LoadingButton>
        </>
      }
    >
      <div className="gd-sa-form-stack">
        <label>Collection name *<input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>Scope
          <select value={scope} onChange={(e) => setScope(e.target.value === "business" ? "business" : "global")}>
            <option value="global">Global promotional collection</option>
            <option value="business">Business-specific collection</option>
          </select>
        </label>
        <label>Description<textarea value={description} onChange={(e) => setDescription(e.target.value)} /></label>
        <label>Status
          <select value={status} onChange={(e) => setStatus(e.target.value === "hidden" ? "hidden" : "active")}>
            <option value="active">Active</option>
            <option value="hidden">Hidden</option>
          </select>
        </label>
      </div>
    </ModalDialog>
  );
}
