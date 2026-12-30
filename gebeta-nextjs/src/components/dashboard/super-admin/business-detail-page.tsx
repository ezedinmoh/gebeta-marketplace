"use client";
import { useState } from "react";
import { Link } from "@/lib/navigation";
import { ArrowLeft, MapPin, MessageSquarePlus } from "lucide-react";
import type { BusinessLegalDocument, Vendor } from "@/lib/catalog";
import {
  getAccountStatus,
  getBusinessOwnerSummary,
  getOperationalStatus,
  getStorefrontStatus,
  getVerificationStatus,
} from "@/services/dashboard/business-rules";
import type { DashboardData } from "@/services/dashboard/repository";
import { toast } from "sonner";
import { useDashboardMutation } from "../hooks";
import {
  BusinessNoteDialog,
  ChangeBusinessStatusDialog,
  EditBusinessDialog,
  ManageOwnerDialog,
} from "./business-dialogs";
import { CustomerStorefrontPreviewDialog } from "./business-product-dialogs";
import { BusinessActivityTab, BusinessFinanceTab } from "./business-tab-finance";
import {
  BusinessDeliveryTab,
  BusinessOrdersTab,
  BusinessReviewsSupportTab,
} from "./business-tab-ops";
import { BusinessOverviewTab } from "./business-tab-overview";
import {
  BusinessInfoTab,
  BusinessOwnerTab,
  BusinessVerificationTab,
} from "./business-tab-people";
import { BusinessProductsTab } from "./business-tab-products";
import { BusinessBranchesTab } from "./business-tab-branches";
import {
  AddDocumentDialog,
  ReviewDocumentDialog,
  VerificationDecisionDialog,
} from "./business-verify-dialogs";
import { ActionMenu } from "./controls";
import { dateLabel } from "./page-utils";
import { Status } from "./ui";

const WORKSPACE_TABS = [
  { id: "overview", num: "01", label: "Overview" },
  { id: "owner", num: "02", label: "Owner & Account" },
  { id: "verification", num: "03", label: "Verification & Legal" },
  { id: "info", num: "04", label: "Business Info" },
  { id: "branches", num: "05", label: "Branches" },
  { id: "products", num: "06", label: "Products & Menu" },
  { id: "orders", num: "07", label: "Orders" },
  { id: "finance", num: "08", label: "Finance & Commission" },
  { id: "delivery", num: "09", label: "Delivery" },
  { id: "reviews", num: "10", label: "Reviews & Support" },
  { id: "activity", num: "11", label: "Activity & History" },
] as const;

export function SuperAdminBusinessDetailPage({
  vendor,
  data,
}: {
  vendor: Vendor;
  data: DashboardData;
}) {
  const mutation = useDashboardMutation();
  const [tab, setTab] = useState<string>("overview");
  const [nowMs] = useState(() => Date.now());
  const [showEdit, setShowEdit] = useState(false);
  const [showOwner, setShowOwner] = useState(false);
  const [showStatus, setShowStatus] = useState(false);
  const [showVerify, setShowVerify] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [addDoc, setAddDoc] = useState<{ open: boolean; doc?: BusinessLegalDocument }>({ open: false });
  const [reviewDoc, setReviewDoc] = useState<BusinessLegalDocument | null>(null);

  const owner = getBusinessOwnerSummary(vendor, data.accounts);
  const zones = data.zones.map((z) => z.name);
  const bizProducts = data.products.filter((p) => p.vendorId === vendor.id);
  const ver = getVerificationStatus(vendor);
  const acc = getAccountStatus(vendor);
  const op = getOperationalStatus(vendor);
  const storefront = getStorefrontStatus(vendor);

  async function toggleAvailability() {
    try {
      await mutation.mutateAsync({
        resource: "businesses",
        action: "update",
        id: vendor.id,
        value: "open",
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not change availability.");
    }
  }

  return (
    <div className="gd-sa-page-stack">
      <Link className="gd-back-link" to="/dashboard/businesses">
        <ArrowLeft size={16} aria-hidden="true" /> All businesses
      </Link>

      {/* Persistent Business Profile Header */}
      <section className="gd-sa-biz-header">
        <div className="gd-sa-biz-header-main">
          {vendor.cover && <img className="gd-sa-biz-logo" src={vendor.cover} alt={vendor.name} />}
          <div className="gd-sa-biz-identity">
            <div className="gd-sa-badge-row">
              <h1>{vendor.name}</h1>
              <span className="gd-sa-biz-id">{vendor.id}</span>
            </div>
            <p>
              {vendor.category} · Owner: <strong>{owner.name}</strong> ·{" "}
              <MapPin size={13} aria-hidden="true" /> {vendor.location}
              {vendor.createdAt ? ` · Registered ${dateLabel(vendor.createdAt)}` : ""}
            </p>
            <div className="gd-sa-badge-row">
              <Status domain="verification" value={ver} />
              <Status domain="account" value={acc} />
              <Status domain="content" value={op} />
              <Status domain="content" value={storefront} />
            </div>
          </div>
        </div>

        <div className="gd-sa-biz-header-actions">
          <button type="button" className="gd-secondary" onClick={() => setShowEdit(true)}>Edit Business</button>
          <button type="button" className="gd-secondary" onClick={() => setShowOwner(true)}>Manage Owner</button>
          <button type="button" className="gd-secondary" onClick={() => setTab("products")}>Manage Products</button>
          <button type="button" className="gd-secondary" disabled={mutation.isPending} onClick={() => void toggleAvailability()}>
            {op === "open" ? "Set Closed" : "Set Open"}
          </button>
          <button type="button" className="gd-sa-danger" onClick={() => setShowStatus(true)}>
            {acc === "suspended" ? "Reactivate" : "Suspend"}
          </button>
          <ActionMenu
            label="More business actions"
            items={[
              { id: "preview", label: "View as Customer", onSelect: () => setShowPreview(true) },
              { id: "verify", label: "Verification decision", onSelect: () => setShowVerify(true) },
              { id: "note", label: "Add internal note", onSelect: () => setShowNote(true) },
            ]}
          />
        </div>
      </section>

      {/* 10 Internal Workspace Tabs */}
      <nav className="gd-sa-tabs gd-sa-workspace-tabs" aria-label="Business workspace sections">
        {WORKSPACE_TABS.map((t) => (
          <button
            type="button"
            key={t.id}
            className={tab === t.id ? "active" : ""}
            onClick={() => setTab(t.id)}
          >
            <small>{t.num}</small> {t.label}
          </button>
        ))}
      </nav>

      {/* Active Section */}
      {tab === "overview" && (
        <BusinessOverviewTab vendor={vendor} data={data} nowMs={nowMs} onNavigateTab={setTab} />
      )}
      {tab === "owner" && (
        <BusinessOwnerTab vendor={vendor} data={data} onEditOwner={() => setShowOwner(true)} />
      )}
      {tab === "verification" && (
        <BusinessVerificationTab
          vendor={vendor}
          onOpenDecision={() => setShowVerify(true)}
          onAddDoc={(doc) => setAddDoc(doc ? { open: true, doc } : { open: true })}
          onReviewDoc={(doc) => setReviewDoc(doc)}
        />
      )}
      {tab === "info" && (
        <BusinessInfoTab
          vendor={vendor}
          onEdit={() => setShowEdit(true)}
          onPreview={() => setShowPreview(true)}
        />
      )}
      {tab === "branches" && <BusinessBranchesTab vendor={vendor} data={data} />}
      {tab === "products" && <BusinessProductsTab vendor={vendor} data={data} />}
      {tab === "orders" && <BusinessOrdersTab vendor={vendor} data={data} />}
      {tab === "finance" && <BusinessFinanceTab vendor={vendor} data={data} />}
      {tab === "delivery" && <BusinessDeliveryTab vendor={vendor} data={data} nowMs={nowMs} />}
      {tab === "reviews" && <BusinessReviewsSupportTab vendor={vendor} data={data} />}
      {tab === "activity" && <BusinessActivityTab vendor={vendor} data={data} />}

      {/* Internal Quick Notes Bar */}
      {(vendor.internalNotes?.length ?? 0) > 0 && (
        <section className="gd-sa-panel">
          <div className="gd-sa-panel-head">
            <h2>Internal business notes ({vendor.internalNotes!.length})</h2>
            <button type="button" className="gd-text-btn" onClick={() => setShowNote(true)}>
              <MessageSquarePlus size={14} aria-hidden="true" /> Add note
            </button>
          </div>
          <div className="gd-sa-event-list">
            {vendor.internalNotes!.slice(0, 5).map((n) => (
              <div className="gd-sa-event-item" key={n.id}>
                <p>{n.text}</p>
                <small>{n.author} · {dateLabel(n.createdAt)}</small>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Preview shortcut hint */}
      {showPreview && (
        <CustomerStorefrontPreviewDialog
          vendor={vendor}
          products={bizProducts}
          onClose={() => setShowPreview(false)}
        />
      )}
      {showEdit && <EditBusinessDialog vendor={vendor} zones={zones} onClose={() => setShowEdit(false)} />}
      {showOwner && <ManageOwnerDialog vendor={vendor} accounts={data.accounts} onClose={() => setShowOwner(false)} />}
      {showStatus && <ChangeBusinessStatusDialog vendor={vendor} onClose={() => setShowStatus(false)} />}
      {showVerify && <VerificationDecisionDialog vendor={vendor} onClose={() => setShowVerify(false)} />}
      {showNote && <BusinessNoteDialog vendor={vendor} onClose={() => setShowNote(false)} />}
      {addDoc.open && (
        <AddDocumentDialog
          vendor={vendor}
          {...(addDoc.doc ? { initialType: addDoc.doc.type } : {})}
          onClose={() => setAddDoc({ open: false })}
        />
      )}
      {reviewDoc && (
        <ReviewDocumentDialog vendor={vendor} doc={reviewDoc} onClose={() => setReviewDoc(null)} />
      )}
    </div>
  );
}
