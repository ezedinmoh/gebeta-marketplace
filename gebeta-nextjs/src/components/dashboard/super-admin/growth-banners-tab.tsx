import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock3,
  Eye,
  EyeOff,
  Image as ImageIcon,
  LayoutTemplate,
  Pencil,
  Plus,
  Smartphone,
} from "lucide-react";
import type { Banner, HomeSectionType } from "@/services/dashboard/types";
import {
  deriveBannerStatus,
  detectBannerScheduleConflicts,
  getEffectiveHomeSections,
  GROWTH_AUDIENCE_SEGMENTS,
  resolveHomeSectionPreview,
} from "@/services/dashboard/growth-rules";
import { useDashboardMutation } from "../hooks";
import { ModalDialog } from "./controls";
import { DetailList, dateLabel, type SuperAdminPageProps } from "./page-utils";
import { DetailDrawer, InlineNotice, MetricCard, SectionPanel, Status } from "./ui";

const SECTION_TYPES: Array<{ id: HomeSectionType; label: string }> = [
  { id: "main_banners", label: "Main banners carousel" },
  { id: "categories", label: "Categories" },
  { id: "featured_businesses", label: "Featured businesses" },
  { id: "popular_products", label: "Popular products" },
  { id: "recommended", label: "Recommended for you" },
  { id: "new_arrivals", label: "New arrivals" },
  { id: "special_offers", label: "Special offers" },
  { id: "nearby_businesses", label: "Nearby businesses" },
  { id: "featured_menus", label: "Featured menus" },
  { id: "seasonal", label: "Seasonal curated" },
];

export function GrowthBannersTab({
  data,
  nowMs,
}: {
  data: SuperAdminPageProps["data"];
  nowMs: number;
}) {
  const mutation = useDashboardMutation();
  const [subTab, setSubTab] = useState<"banners" | "sections" | "preview">("banners");
  const [selectedBanner, setSelectedBanner] = useState<Banner | null>(null);
  const [showBannerForm, setShowBannerForm] = useState(false);
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [showSectionForm, setShowSectionForm] = useState(false);

  // Banner form
  const [bTitle, setBTitle] = useState("");
  const [bSubtitle, setBSubtitle] = useState("");
  const [bSlot, setBSlot] = useState("Marketplace hero");
  const [bImage, setBImage] = useState("/assets/hero-market.webp");
  const [bCta, setBCta] = useState("Order now");
  const [bDestType, setBDestType] = useState<"business" | "product" | "promotion" | "category" | "campaign" | "route">("promotion");
  const [bAudience, setBAudience] = useState<string>(GROWTH_AUDIENCE_SEGMENTS[0]);
  const [bPriority, setBPriority] = useState(1);
  const [bStart, setBStart] = useState(() => new Date(nowMs).toISOString().slice(0, 10));
  const [bEnd, setBEnd] = useState(() => new Date(nowMs + 30 * 86400000).toISOString().slice(0, 10));

  // Section form
  const [sTitle, setSTitle] = useState("");
  const [sSubtitle, setSSubtitle] = useState("");
  const [sType, setSType] = useState<HomeSectionType>("featured_businesses");
  const [sSource, setSSource] = useState<"manual" | "automatic">("automatic");
  const [sMaxItems, setSMaxItems] = useState(6);
  const [sAudience, setSAudience] = useState<string>(GROWTH_AUDIENCE_SEGMENTS[0]);
  const [sSelectedIds, setSSelectedIds] = useState("");

  const banners = data.superAdmin?.banners ?? [];
  const sections = useMemo(() => getEffectiveHomeSections(data.superAdmin?.homeSections), [data.superAdmin?.homeSections]);
  const conflicts = useMemo(() => detectBannerScheduleConflicts(banners, nowMs), [banners, nowMs]);
  const activeBanners = banners
    .filter((b) => deriveBannerStatus(b, nowMs) === "published")
    .toSorted((a, b) => (a.priority ?? 1) - (b.priority ?? 1));

  function openNewBanner() {
    setEditingBannerId(null);
    setBTitle("");
    setBSubtitle("");
    setBSlot("Marketplace hero");
    setBImage("/assets/hero-market.webp");
    setBCta("Order now");
    setBDestType("promotion");
    setBAudience(GROWTH_AUDIENCE_SEGMENTS[0]);
    setBPriority(1);
    setShowBannerForm(true);
  }

  function openEditBanner(b: Banner) {
    setEditingBannerId(b.id);
    setBTitle(b.title);
    setBSubtitle(b.subtitle);
    setBSlot(b.slot);
    setBImage(b.image);
    setBCta(b.ctaLabel ?? "Explore");
    setBDestType(b.destinationType ?? "promotion");
    setBAudience(b.audience ?? GROWTH_AUDIENCE_SEGMENTS[0]);
    setBPriority(b.priority ?? 1);
    setBStart(b.startsAt.slice(0, 10));
    setBEnd(b.endsAt.slice(0, 10));
    setShowBannerForm(true);
  }

  return (
    <div className="gd-sa-page-stack">
      <div className="gd-sa-grid-4">
        <MetricCard label="Banners" value={banners.length} icon={ImageIcon} tone="plum" detail="Admin-managed only" />
        <MetricCard label="Published" value={activeBanners.length} icon={CheckCircle2} tone="green" detail="Active in mobile preview" />
        <MetricCard label="Home sections" value={sections.filter((s) => s.visible && !s.archived).length} icon={LayoutTemplate} tone="blue" detail="Manual + automatic rules" />
        <MetricCard label="Schedule overlaps" value={conflicts.length} icon={AlertTriangle} tone={conflicts.length ? "orange" : "green"} detail="Automatic expiration active" />
      </div>

      {conflicts.length > 0 && (
        <InlineNotice tone="warning" title="Banner schedule overlap detected">
          {conflicts.map((c) => `${c.slot} (${c.count} overlapping: ${c.titles.join(", ")})`).join(" · ")}
        </InlineNotice>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <div className="gd-sa-tabs">
          <button className={subTab === "banners" ? "active" : ""} onClick={() => setSubTab("banners")}>Banners ({banners.length})</button>
          <button className={subTab === "sections" ? "active" : ""} onClick={() => setSubTab("sections")}>Home Sections ({sections.length})</button>
          <button className={subTab === "preview" ? "active" : ""} onClick={() => setSubTab("preview")}><Smartphone size={13} /> Mobile Preview</button>
        </div>
        {subTab === "banners" && (
          <button className="gd-primary" onClick={openNewBanner}><Plus size={14} /> Add banner</button>
        )}
        {subTab === "sections" && (
          <button className="gd-primary" onClick={() => { setSTitle(""); setSSubtitle(""); setSSelectedIds(""); setShowSectionForm(true); }}><Plus size={14} /> Add section</button>
        )}
      </div>

      {subTab === "banners" && (
        <div className="gd-sa-content-grid">
          {banners.map((b) => {
            const st = deriveBannerStatus(b, nowMs);
            return (
              <article className="gd-sa-content-card" key={b.id}>
                <img src={b.image} alt={b.title} />
                <div className="gd-sa-content-card-body">
                  <div className="gd-sa-card-heading">
                    <Status value={st} />
                    <small>Priority #{b.priority ?? 1}</small>
                  </div>
                  <h3>{b.title}</h3>
                  <p>{b.slot} · {b.destinationType ?? "promotion"} · {b.audience ?? "All customers"}</p>
                  <small>{dateLabel(b.startsAt)} → {dateLabel(b.endsAt)}</small>
                  <div className="gd-sa-card-actions">
                    <button className="gd-secondary" onClick={() => setSelectedBanner(b)}>Details</button>
                    <button className="gd-secondary" onClick={() => openEditBanner(b)}><Pencil size={13} /> Edit</button>
                    <button
                      className="gd-secondary"
                      onClick={() =>
                        mutation.mutate({
                          resource: "banners",
                          action: "update",
                          id: b.id,
                          value: st === "published" ? "pause" : "publish",
                        })
                      }
                    >
                      {st === "published" ? "Pause" : "Publish"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {subTab === "sections" && (
        <SectionPanel title="Customer app home sections" description="Reorder, toggle visibility, and configure manual or automatic content rules. Suspended businesses and unavailable products are automatically excluded.">
          <div className="gd-sa-form-stack">
            {sections.map((sec, idx) => {
              const preview = resolveHomeSectionPreview(sec, data.vendors, data.products, data.promotions, nowMs);
              return (
                <div key={sec.id} className="gd-sa-attention-row" style={{ alignItems: "center", gap: 12 }}>
                  <div style={{ flex: 1 }}>
                    <strong>{idx + 1}. {sec.title}</strong>
                    <small style={{ display: "block" }}>
                      {sec.source} · {sec.type} · max {sec.maxItems} · {sec.audience}
                      {preview.excludedCount > 0 ? ` · ${preview.excludedCount} ineligible excluded` : ""}
                    </small>
                  </div>
                  <Status value={sec.visible && !sec.archived ? "visible" : "hidden"} />
                  <div style={{ display: "flex", gap: 4 }}>
                    <button className="gd-secondary" aria-label={`Move ${sec.title} up`} disabled={idx === 0} onClick={() => mutation.mutate({ resource: "banners", action: "update", id: sec.id, value: "section_up" })}><ArrowUp size={13} /></button>
                    <button className="gd-secondary" aria-label={`Move ${sec.title} down`} disabled={idx === sections.length - 1} onClick={() => mutation.mutate({ resource: "banners", action: "update", id: sec.id, value: "section_down" })}><ArrowDown size={13} /></button>
                    <button className="gd-secondary" aria-label={`Toggle ${sec.title}`} onClick={() => mutation.mutate({ resource: "banners", action: "update", id: sec.id, value: "section_toggle" })}>{sec.visible ? <Eye size={13} /> : <EyeOff size={13} />}</button>
                    <button className="gd-secondary" aria-label={`Archive ${sec.title}`} onClick={() => mutation.mutate({ resource: "banners", action: "update", id: sec.id, value: "section_archive" })}><Archive size={13} /></button>
                  </div>
                </div>
              );
            })}
          </div>
        </SectionPanel>
      )}

      {subTab === "preview" && (
        <SectionPanel title="Mobile Flutter Home Screen Preview" description="Demo layout mirror using live business active status, product availability, and section order.">
          <div
            style={{
              maxWidth: 390,
              margin: "0 auto",
              border: "1px solid var(--gd-line)",
              borderRadius: 24,
              padding: 16,
              background: "var(--gd-bg)",
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong>Gebeta · Home Preview</strong>
              <span className="gd-sa-kpi-note" style={{ margin: 0 }}>Demo schema</span>
            </div>
            {activeBanners[0] && (
              <div style={{ borderRadius: 14, overflow: "hidden", border: "1px solid var(--gd-line)", background: "var(--gd-card)" }}>
                <img src={activeBanners[0].image} alt={activeBanners[0].title} style={{ width: "100%", height: 140, objectFit: "cover" }} />
                <div style={{ padding: 12 }}>
                  <strong>{activeBanners[0].title}</strong>
                  <p style={{ fontSize: 12, margin: "4px 0" }}>{activeBanners[0].subtitle}</p>
                  <small>{activeBanners[0].ctaLabel ?? "Explore"} → {activeBanners[0].destinationType ?? "promotion"}</small>
                </div>
              </div>
            )}
            {sections.filter((s) => s.visible && !s.archived && s.type !== "main_banners").map((sec) => {
              const preview = resolveHomeSectionPreview(sec, data.vendors, data.products, data.promotions, nowMs);
              return (
                <div key={sec.id} style={{ padding: 10, borderRadius: 12, border: "1px solid var(--gd-line)", background: "var(--gd-card)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                    <strong style={{ fontSize: 13 }}>{sec.title}</strong>
                    <small>{sec.source}</small>
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {preview.labels.length ? preview.labels.map((label) => (
                      <span key={label} style={{ fontSize: 11, padding: "4px 8px", borderRadius: 999, border: "1px solid var(--gd-line)" }}>{label}</span>
                    )) : <small>No eligible items currently active.</small>}
                  </div>
                </div>
              );
            })}
          </div>
        </SectionPanel>
      )}

      {selectedBanner && (
        <DetailDrawer
          title={selectedBanner.title}
          eyebrow="BANNER DETAILS"
          onClose={() => setSelectedBanner(null)}
          footer={
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button className="gd-secondary" onClick={() => { mutation.mutate({ resource: "banners", action: "update", id: selectedBanner.id, value: "duplicate" }); setSelectedBanner(null); }}>Duplicate</button>
              <button className="gd-secondary" onClick={() => { mutation.mutate({ resource: "banners", action: "update", id: selectedBanner.id, value: "archive" }); setSelectedBanner(null); }}>Archive</button>
              <button className="gd-secondary" onClick={() => { mutation.mutate({ resource: "banners", action: "update", id: selectedBanner.id, value: "schedule" }); setSelectedBanner(null); }}><Clock3 size={13} /> Schedule</button>
              <button className="gd-primary" onClick={() => { mutation.mutate({ resource: "banners", action: "update", id: selectedBanner.id, value: "publish" }); setSelectedBanner(null); }}>Publish (demo)</button>
            </div>
          }
        >
          <div className="gd-sa-page-stack">
            <img src={selectedBanner.image} alt={selectedBanner.title} style={{ width: "100%", borderRadius: 12, maxHeight: 180, objectFit: "cover" }} />
            <Status value={deriveBannerStatus(selectedBanner, nowMs)} />
            <DetailList items={[
              ["Slot", selectedBanner.slot],
              ["CTA label", selectedBanner.ctaLabel ?? "Explore"],
              ["Destination", selectedBanner.destinationType ?? "promotion"],
              ["Audience", selectedBanner.audience ?? "All customers"],
              ["Priority", `#${selectedBanner.priority ?? 1}`],
              ["Starts", dateLabel(selectedBanner.startsAt)],
              ["Ends", dateLabel(selectedBanner.endsAt)],
            ]} />
          </div>
        </DetailDrawer>
      )}

      {showBannerForm && (
        <ModalDialog
          title={editingBannerId ? "Edit banner" : "Add banner"}
          description="Gebeta Admin-only banner publishing with scheduling and deep-link CTA."
          onClose={() => setShowBannerForm(false)}
          footer={
            <>
              <button className="gd-secondary" onClick={() => setShowBannerForm(false)}>Cancel</button>
              <button
                className="gd-primary"
                onClick={() => {
                  const payload = {
                    slot: bSlot,
                    image: bImage,
                    ctaLabel: bCta,
                    destinationType: bDestType,
                    audience: bAudience,
                    priority: bPriority,
                    startsAt: `${bStart}T00:00:00.000Z`,
                    endsAt: `${bEnd}T23:59:59.000Z`,
                  };
                  if (editingBannerId) {
                    mutation.mutate({ resource: "banners", action: "update", id: editingBannerId, value: "edit", name: bTitle, message: bSubtitle, payload });
                  } else {
                    mutation.mutate({ resource: "banners", action: "create", name: bTitle, message: bSubtitle, payload });
                  }
                  setShowBannerForm(false);
                }}
              >
                Save banner (demo)
              </button>
            </>
          }
        >
          <div className="gd-sa-form-stack">
            <label>Title<input value={bTitle} onChange={(e) => setBTitle(e.target.value)} placeholder="Weekend Free Delivery" /></label>
            <label>Subtitle<textarea value={bSubtitle} onChange={(e) => setBSubtitle(e.target.value)} placeholder="Short banner copy…" /></label>
            <div className="gd-sa-form-grid">
              <label>Slot
                <select value={bSlot} onChange={(e) => setBSlot(e.target.value)}>
                  <option>Marketplace hero</option>
                  <option>Featured collection</option>
                  <option>Business spotlight</option>
                  <option>Promotional strip</option>
                </select>
              </label>
              <label>Image
                <select value={bImage} onChange={(e) => setBImage(e.target.value)}>
                  <option value="/assets/hero-market.webp">Marketplace</option>
                  <option value="/assets/hero-spris-banner.webp">Fresh drinks</option>
                  <option value="/assets/marketplace-discovery.webp">Local kitchens</option>
                  <option value="/assets/offer-juice-trio-banner.webp">Weekend offer</option>
                </select>
              </label>
              <label>CTA label<input value={bCta} onChange={(e) => setBCta(e.target.value)} /></label>
              <label>Destination
                <select value={bDestType} onChange={(e) => {
                  const val = e.target.value;
                  if (val === "business" || val === "product" || val === "promotion" || val === "category" || val === "campaign" || val === "route") {
                    setBDestType(val);
                  }
                }}>
                  <option value="promotion">Promotion</option>
                  <option value="business">Business</option>
                  <option value="product">Product</option>
                  <option value="category">Category</option>
                  <option value="campaign">Campaign</option>
                  <option value="route">Custom route</option>
                </select>
              </label>
              <label>Audience
                <select value={bAudience} onChange={(e) => setBAudience(e.target.value)}>
                  {GROWTH_AUDIENCE_SEGMENTS.map((seg) => <option key={seg} value={seg}>{seg}</option>)}
                </select>
              </label>
              <label>Priority<input type="number" min={1} max={10} value={bPriority} onChange={(e) => setBPriority(Math.max(1, Number(e.target.value)))} /></label>
              <label>Starts<input type="date" value={bStart} onChange={(e) => setBStart(e.target.value)} /></label>
              <label>Ends<input type="date" min={bStart} value={bEnd} onChange={(e) => setBEnd(e.target.value)} /></label>
            </div>
          </div>
        </ModalDialog>
      )}

      {showSectionForm && (
        <ModalDialog
          title="Add home screen section"
          description="Supports manual item selection or automatic eligibility-aware rules."
          onClose={() => setShowSectionForm(false)}
          footer={
            <>
              <button className="gd-secondary" onClick={() => setShowSectionForm(false)}>Cancel</button>
              <button
                className="gd-primary"
                onClick={() => {
                  mutation.mutate({
                    resource: "banners",
                    action: "update",
                    value: "section_save",
                    name: sTitle,
                    payload: {
                      title: sTitle,
                      subtitle: sSubtitle,
                      type: sType,
                      source: sSource,
                      maxItems: sMaxItems,
                      audience: sAudience,
                      selectedIds: sSelectedIds,
                    },
                  });
                  setShowSectionForm(false);
                }}
              >
                Save section
              </button>
            </>
          }
        >
          <div className="gd-sa-form-stack">
            <label>Section title<input value={sTitle} onChange={(e) => setSTitle(e.target.value)} placeholder="Ramadan Specials" /></label>
            <label>Subtitle<input value={sSubtitle} onChange={(e) => setSSubtitle(e.target.value)} placeholder="Handpicked evening menus" /></label>
            <div className="gd-sa-form-grid">
              <label>Section type
                <select value={sType} onChange={(e) => { const f = SECTION_TYPES.find((t) => t.id === e.target.value); if (f) setSType(f.id); }}>
                  {SECTION_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
              </label>
              <label>Content source
                <select value={sSource} onChange={(e) => setSSource(e.target.value === "manual" ? "manual" : "automatic")}>
                  <option value="automatic">Automatic (active/available only)</option>
                  <option value="manual">Manual selection</option>
                </select>
              </label>
              <label>Max items<input type="number" min={1} max={20} value={sMaxItems} onChange={(e) => setSMaxItems(Number(e.target.value))} /></label>
              <label>Audience
                <select value={sAudience} onChange={(e) => setSAudience(e.target.value)}>
                  {GROWTH_AUDIENCE_SEGMENTS.map((seg) => <option key={seg} value={seg}>{seg}</option>)}
                </select>
              </label>
            </div>
            {sSource === "manual" && (
              <label>Selected IDs (comma-separated)
                <input value={sSelectedIds} onChange={(e) => setSSelectedIds(e.target.value)} placeholder="shop-1, shop-2" />
              </label>
            )}
          </div>
        </ModalDialog>
      )}
    </div>
  );
}
