import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock3,
  Megaphone,
  Pencil,
  Plus,
  Radio,
  Send,
  ShieldCheck,
} from "lucide-react";
import type { Campaign } from "@/services/dashboard/types";
import {
  estimateSegmentAudience,
  GROWTH_AUDIENCE_SEGMENTS,
  GROWTH_CHANNELS,
  type GrowthChannel,
} from "@/services/dashboard/growth-rules";
import { useDashboardMutation } from "../hooks";
import { ModalDialog } from "./controls";
import { DataTable } from "./data-table";
import { DetailList, dateLabel, type SuperAdminPageProps } from "./page-utils";
import { DetailDrawer, InlineNotice, MetricCard, SectionPanel, Status } from "./ui";

export function GrowthCampaignsTab({
  data,
  nowMs,
}: {
  data: SuperAdminPageProps["data"];
  nowMs: number;
}) {
  const mutation = useDashboardMutation();
  const [subTab, setSubTab] = useState<"campaigns" | "broadcasts">("campaigns");
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null);
  const [showCampaignForm, setShowCampaignForm] = useState(false);
  const [showBroadcastForm, setShowBroadcastForm] = useState(false);

  // Campaign form
  const [cName, setCName] = useState("");
  const [cObjective, setCObjective] = useState("Customer acquisition");
  const [cChannel, setCChannel] = useState<GrowthChannel>("Push");
  const [cSegment, setCSegment] = useState<string>(GROWTH_AUDIENCE_SEGMENTS[0]);
  const [cPromoId, setCPromoId] = useState("");
  const [cBody, setCBody] = useState("");

  // Broadcast form
  const [bTitle, setBTitle] = useState("");
  const [bBody, setBBody] = useState("");
  const [bChannel, setBChannel] = useState<GrowthChannel>("Push");
  const [bSegment, setBSegment] = useState<string>(GROWTH_AUDIENCE_SEGMENTS[0]);
  const [bExcludePromo, setBExcludePromo] = useState("");
  const [bDeepLink, setBDeepLink] = useState("/marketplace");
  const [bSendNow, setBSendNow] = useState(false);

  const customers = useMemo(
    () => data.accounts.filter((a) => a.roles.includes("customer")),
    [data.accounts],
  );
  const broadcastEstimate = useMemo(
    () => estimateSegmentAudience(bSegment, customers, data.orders, nowMs),
    [bSegment, customers, data.orders, nowMs],
  );
  const campaignEstimate = useMemo(
    () => estimateSegmentAudience(cSegment, customers, data.orders, nowMs),
    [cSegment, customers, data.orders, nowMs],
  );

  const campaigns = data.superAdmin?.campaigns ?? [];
  const broadcasts = data.superAdmin?.broadcasts ?? [];

  return (
    <div className="gd-sa-page-stack">
      <div className="gd-sa-grid-4">
        <MetricCard label="Campaigns" value={campaigns.length} icon={Megaphone} tone="plum" detail="Planned marketing library" />
        <MetricCard label="Scheduled / Active" value={campaigns.filter((c) => c.status === "scheduled" || c.status === "active").length} icon={Clock3} tone="blue" detail="Local demo status" />
        <MetricCard label="Broadcasts recorded" value={broadcasts.length} icon={Radio} tone="green" detail="Push & Email" />
        <MetricCard label="Opt-out respected" value={broadcastEstimate.optOutExcluded} icon={ShieldCheck} tone="orange" detail="Excluded from current segment" />
      </div>

      <InlineNotice tone="warning" title="Demo communication safeguards">
        Supports <strong>Push notifications and Email</strong> with Customers-segment targeting and opt-out exclusions. No external message is sent in this demo and no fake open/click metrics are fabricated.
      </InlineNotice>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <div className="gd-sa-tabs">
          <button className={subTab === "campaigns" ? "active" : ""} onClick={() => setSubTab("campaigns")}>Campaigns ({campaigns.length})</button>
          <button className={subTab === "broadcasts" ? "active" : ""} onClick={() => setSubTab("broadcasts")}>Broadcasts ({broadcasts.length})</button>
        </div>
        {subTab === "campaigns" ? (
          <button className="gd-primary" onClick={() => { setCName(""); setCBody(""); setShowCampaignForm(true); }}><Plus size={14} /> Create campaign</button>
        ) : (
          <button className="gd-primary" onClick={() => { setBTitle(""); setBBody(""); setShowBroadcastForm(true); }}><Send size={14} /> New broadcast</button>
        )}
      </div>

      {subTab === "campaigns" && (
        <DataTable
          rows={campaigns}
          viewKey="growth-campaigns-v2"
          getId={(c) => c.id}
          onRowClick={setSelectedCampaign}
          columns={[
            { id: "name", label: "Campaign", sortValue: (c) => c.name, render: (c) => <><strong>{c.name}</strong><small>{c.objective ?? c.segment} · Demo</small></> },
            { id: "channel", label: "Channel", sortValue: (c) => c.channel, render: (c) => <Status value={c.channel} /> },
            { id: "segment", label: "Audience", sortValue: (c) => c.segment, render: (c) => `${c.segment} (~${c.audience})` },
            { id: "promo", label: "Linked promo", sortValue: (c) => c.promotionId ?? "", render: (c) => c.promotionId ?? "—" },
            { id: "status", label: "Status", sortValue: (c) => c.status, render: (c) => <Status value={c.status} /> },
          ]}
        />
      )}

      {subTab === "broadcasts" && (
        broadcasts.length ? (
          <DataTable
            rows={broadcasts}
            viewKey="growth-broadcasts-v2"
            getId={(b) => b.id}
            columns={[
              { id: "title", label: "Broadcast", sortValue: (b) => b.title, render: (b) => <><strong>{b.title}</strong><small>{b.channel} · {b.segment}</small></> },
              { id: "reach", label: "Reachable", sortValue: (b) => b.audienceCount, render: (b) => `${b.audienceCount} (${b.optOutExcluded} opted out)` },
              { id: "link", label: "Deep link", sortValue: (b) => b.deepLink ?? "", render: (b) => b.deepLink ?? "—" },
              { id: "date", label: "Created", sortValue: (b) => b.createdAt, render: (b) => dateLabel(b.createdAt) },
              { id: "status", label: "Status", sortValue: (b) => b.status, render: (b) => <Status value={b.status} /> },
              {
                id: "act",
                label: "Action",
                render: (b) => b.status !== "sent_demo" && b.status !== "cancelled" ? (
                  <div style={{ display: "flex", gap: 6 }}>
                    <button className="gd-secondary" onClick={() => mutation.mutate({ resource: "campaigns", action: "update", id: b.id, value: "broadcast_send" })}>
                      <CheckCircle2 size={13} /> Send demo
                    </button>
                    <button className="gd-secondary" onClick={() => mutation.mutate({ resource: "campaigns", action: "update", id: b.id, value: "broadcast_cancel" })}>
                      Cancel
                    </button>
                  </div>
                ) : <small>{b.status === "cancelled" ? "Cancelled" : "Sent (demo)"}</small>,
              },
            ]}
          />
        ) : (
          <SectionPanel title="No broadcasts created yet">
            <p className="gd-sa-kpi-note">Send single Push or Email announcements to all customers or targeted segments with opt-out safeguards.</p>
          </SectionPanel>
        )
      )}

      {selectedCampaign && (
        <DetailDrawer
          title={selectedCampaign.name}
          eyebrow="CAMPAIGN WORKSPACE"
          onClose={() => setSelectedCampaign(null)}
          footer={
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button className="gd-secondary" onClick={() => { mutation.mutate({ resource: "campaigns", action: "update", id: selectedCampaign.id, value: "completed" }); setSelectedCampaign(null); }}>Complete</button>
              <button className="gd-secondary" onClick={() => { mutation.mutate({ resource: "campaigns", action: "update", id: selectedCampaign.id, value: "cancelled" }); setSelectedCampaign(null); }}>Cancel</button>
              <button className="gd-primary" onClick={() => { mutation.mutate({ resource: "campaigns", action: "update", id: selectedCampaign.id, value: selectedCampaign.status === "scheduled" ? "paused" : "scheduled" }); setSelectedCampaign(null); }}>
                <Pencil size={13} /> {selectedCampaign.status === "scheduled" ? "Pause" : "Schedule (demo)"}
              </button>
            </div>
          }
        >
          <div className="gd-sa-page-stack">
            <Status value={selectedCampaign.status} />
            <DetailList items={[
              ["Objective", selectedCampaign.objective ?? "Marketing engagement"],
              ["Channel", selectedCampaign.channel],
              ["Audience", `${selectedCampaign.segment} (~${selectedCampaign.audience} reachable)`],
              ["Linked promotion", selectedCampaign.promotionId ?? "None"],
              ["Subject", selectedCampaign.subject],
            ]} />
            <SectionPanel title="Message preview"><p>{selectedCampaign.body}</p></SectionPanel>
          </div>
        </DetailDrawer>
      )}

      {showCampaignForm && (
        <ModalDialog
          title="Create marketing campaign"
          description="Saves locally as a draft. No external message is transmitted."
          onClose={() => setShowCampaignForm(false)}
          footer={
            <>
              <button className="gd-secondary" onClick={() => setShowCampaignForm(false)}>Cancel</button>
              <button
                className="gd-primary"
                onClick={() => {
                  mutation.mutate({
                    resource: "campaigns",
                    action: "create",
                    name: cName,
                    message: cBody,
                    payload: { objective: cObjective, channel: cChannel, segment: cSegment, promotionId: cPromoId, audience: campaignEstimate.reachable || 250 },
                  });
                  setShowCampaignForm(false);
                }}
              >
                Save campaign draft
              </button>
            </>
          }
        >
          <div className="gd-sa-form-stack">
            <label>Campaign name<input value={cName} onChange={(e) => setCName(e.target.value)} placeholder="Weekend Bole Specials" /></label>
            <div className="gd-sa-form-grid">
              <label>Objective<input value={cObjective} onChange={(e) => setCObjective(e.target.value)} /></label>
              <label>Channel
                <select value={cChannel} onChange={(e) => { const f = GROWTH_CHANNELS.find((ch) => ch === e.target.value); if (f) setCChannel(f); }}>
                  {GROWTH_CHANNELS.map((ch) => <option key={ch} value={ch}>{ch}</option>)}
                </select>
              </label>
              <label>Audience segment
                <select value={cSegment} onChange={(e) => setCSegment(e.target.value)}>
                  {GROWTH_AUDIENCE_SEGMENTS.map((seg) => <option key={seg} value={seg}>{seg}</option>)}
                </select>
              </label>
              <label>Associated promotion
                <select value={cPromoId} onChange={(e) => setCPromoId(e.target.value)}>
                  <option value="">None</option>
                  {data.promotions.map((p) => <option key={p.id} value={p.id}>{p.id}</option>)}
                </select>
              </label>
            </div>
            <label>Message<textarea value={cBody} onChange={(e) => setCBody(e.target.value)} placeholder="Compose campaign copy…" /></label>
            <small className="gd-sa-kpi-note">Segment match: {campaignEstimate.reachable} reachable ({campaignEstimate.optOutExcluded} opted out)</small>
          </div>
        </ModalDialog>
      )}

      {showBroadcastForm && (
        <ModalDialog
          title="New customer broadcast"
          description="Mass broadcasts are restricted to authorized Admins and Super Admins."
          onClose={() => setShowBroadcastForm(false)}
          footer={
            <>
              <button className="gd-secondary" onClick={() => setShowBroadcastForm(false)}>Cancel</button>
              <button
                className="gd-primary"
                onClick={() => {
                  mutation.mutate({
                    resource: "campaigns",
                    action: "update",
                    value: "broadcast_create",
                    name: bTitle,
                    message: bBody,
                    payload: {
                      title: bTitle,
                      body: bBody,
                      channel: bChannel,
                      segment: bSegment,
                      excludeRedeemedPromoId: bExcludePromo,
                      deepLink: bDeepLink,
                      audienceCount: broadcastEstimate.reachable,
                      optOutExcluded: broadcastEstimate.optOutExcluded,
                      sendNow: bSendNow,
                    },
                  });
                  setShowBroadcastForm(false);
                }}
              >
                {bSendNow ? "Confirm demo send" : "Save draft"}
              </button>
            </>
          }
        >
          <div className="gd-sa-form-stack">
            <label>Title<input value={bTitle} onChange={(e) => setBTitle(e.target.value)} placeholder="New kitchens now open in Bole" /></label>
            <div className="gd-sa-form-grid">
              <label>Channel
                <select value={bChannel} onChange={(e) => { const f = GROWTH_CHANNELS.find((ch) => ch === e.target.value); if (f) setBChannel(f); }}>
                  {GROWTH_CHANNELS.map((ch) => <option key={ch} value={ch}>{ch}</option>)}
                </select>
              </label>
              <label>Audience
                <select value={bSegment} onChange={(e) => setBSegment(e.target.value)}>
                  {GROWTH_AUDIENCE_SEGMENTS.map((seg) => <option key={seg} value={seg}>{seg}</option>)}
                </select>
              </label>
              <label>Exclude redeemed promo
                <select value={bExcludePromo} onChange={(e) => setBExcludePromo(e.target.value)}>
                  <option value="">No exclusion</option>
                  {data.promotions.map((p) => <option key={p.id} value={p.id}>{p.id}</option>)}
                </select>
              </label>
              <label>Deep link<input value={bDeepLink} onChange={(e) => setBDeepLink(e.target.value)} placeholder="/marketplace" /></label>
            </div>
            <label>Message content<textarea value={bBody} onChange={(e) => setBBody(e.target.value)} placeholder="Write announcement message…" /></label>
            <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input type="checkbox" checked={bSendNow} onChange={(e) => setBSendNow(e.target.checked)} />
              Mark sent immediately (demo only — no external send)
            </label>
            <InlineNotice tone="info" title={`Audience preview: ${broadcastEstimate.reachable} reachable`}>
              {broadcastEstimate.total} total matched · {broadcastEstimate.optOutExcluded} excluded by communication preferences.
            </InlineNotice>
          </div>
        </ModalDialog>
      )}
    </div>
  );
}
