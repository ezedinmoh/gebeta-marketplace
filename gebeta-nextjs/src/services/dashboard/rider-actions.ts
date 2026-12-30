import { createId } from "../storage";
import type { Account, AppData, Rider, RiderAvailabilityState, RiderDocument, RiderVehicle } from "../types";
import type { Command } from "./actions";
import { RIDER_DOC_TYPES, getEffectiveRiderDocuments, getEffectiveRiderVehicles, getEffectiveRiderZones, isRiderDispatchEligible } from "./rider-rules";

const str = (v: unknown, fallback = "") => (typeof v === "string" ? v.trim() : fallback);

/**
 * Admin-direct rider management handlers (no public self-registration, no rider payments, no shifts).
 */
export function handleRiderSubcommand(d: AppData, account: Account, c: Command): string {
  const s = d.superAdmin;
  const now = new Date().toISOString();
  const payload = c.payload ?? {};
  const mode = c.value ?? "toggle_active";

  // Admin-direct rider registration
  if (c.action === "create") {
    const name = str(c.name);
    const phone = str(payload["phone"]);
    const email = str(payload["email"]);
    if (name.length < 2 || !phone) throw new Error("Enter rider full name and phone number.");
    const id = createId("rider");
    const zone = str(payload["zone"], d.zones[0]?.name ?? "Bole");
    const vTypeRaw = str(payload["vehicleType"], "motorcycle");
    const vType: RiderVehicle["type"] =
      vTypeRaw === "bicycle" || vTypeRaw === "car" || vTypeRaw === "other" ? vTypeRaw : "motorcycle";
    const plate = str(payload["plateNumber"], `AA-${id.slice(-4).toUpperCase()}`);
    const created: Rider = {
      id,
      name,
      email: email || `${id}@gebeta.demo`,
      phone,
      address: str(payload["address"]),
      emergencyContact: str(payload["emergencyContact"]),
      zone,
      zones: [zone],
      active: true,
      online: false,
      availabilityState: "offline",
      accountStatus: "active",
      verificationStatus: "pending",
      createdAt: now,
      vehicles: [
        {
          id: createId("veh"),
          type: vType,
          brandModel: str(payload["brandModel"], "Standard Vehicle"),
          plateNumber: plate,
          active: true,
          verified: false,
          addedAt: now,
        },
      ],
      documents: RIDER_DOC_TYPES.map(({ type, label }) => ({
        id: createId("rdoc"),
        type,
        label,
        status: "pending",
      })),
      history: [{ id: createId("rh"), action: "Rider registered by admin (pending verification)", actor: account.name, timestamp: now }],
    };
    s.riders.unshift(created);
    return `Rider "${name}" registered (pending mandatory verification)`;
  }

  const rider = [...d.riders, ...s.riders].find((item) => item.id === c.id);
  if (!rider) throw new Error("Rider not found.");

  const pushHist = (action: string, detail?: string) => {
    rider.history = [
      { id: createId("rh"), action, actor: account.name, ...(detail ? { detail } : {}), timestamp: now },
      ...(rider.history ?? []),
    ].slice(0, 60);
  };

  if (mode === "online" || mode === "availability") {
    const req = str(payload["availabilityState"]);
    const next: RiderAvailabilityState =
      req === "available" || req === "offline" || req === "temporarily_unavailable" || req === "restricted"
        ? req
        : rider.online
          ? "offline"
          : "available";
    if (next === "available") {
      const check = isRiderDispatchEligible(rider);
      if (!check.eligible) throw new Error(check.reason);
    }
    rider.availabilityState = next;
    rider.online = next === "available";
    pushHist("Availability updated by admin", next);
    return `Rider availability set to ${next.replaceAll("_", " ")} (demo)`;
  }

  if (mode === "status" || mode === "toggle_active") {
    const nextStatusRaw = str(payload["accountStatus"], rider.active ? "suspended" : "active");
    const nextStatus: NonNullable<Rider["accountStatus"]> =
      nextStatusRaw === "active" || nextStatusRaw === "suspended" || nextStatusRaw === "pending" || nextStatusRaw === "deactivated"
        ? nextStatusRaw
        : "suspended";
    const reason = str(c.message ?? payload["reason"]);
    if (mode === "status" && !reason) throw new Error("A reason is required for status changes or restrictions.");
    rider.accountStatus = nextStatus;
    rider.active = nextStatus === "active";
    if (!rider.active) {
      rider.online = false;
      rider.availabilityState = "restricted";
    }
    rider.restrictions = [
      { id: createId("rrest"), type: nextStatus, reason: reason || "Admin toggle", actor: account.name, timestamp: now },
      ...(rider.restrictions ?? []),
    ];
    pushHist(`Account status → ${nextStatus}`, reason || undefined);
    return `Rider status set to ${nextStatus} · historical deliveries preserved`;
  }

  if (mode === "zones") {
    const rawZones = str(payload["zones"]).split(",").map((z) => z.trim()).filter(Boolean);
    rider.zones = rawZones.length ? rawZones : getEffectiveRiderZones(rider);
    if (rider.zones[0]) rider.zone = rider.zones[0];
    pushHist("Eligible zones updated", rider.zones.join(", "));
    return `Updated eligible zones (${rider.zones.length}) (demo)`;
  }

  if (mode === "doc_review") {
    const docType = str(payload["docType"]);
    const nextStatus = str(payload["status"]);
    if (nextStatus !== "verified" && nextStatus !== "rejected" && nextStatus !== "expired" && nextStatus !== "pending") {
      throw new Error("Invalid document status.");
    }
    const reason = str(c.message ?? payload["reason"]);
    if (nextStatus === "rejected" && !reason) throw new Error("Provide a rejection reason.");
    const docs = getEffectiveRiderDocuments(rider);
    rider.documents = docs.map((doc) =>
      doc.type !== docType
        ? doc
        : {
            ...doc,
            status: nextStatus,
            ...(reason ? { reason } : {}),
            ...(str(payload["expiryDate"]) ? { expiryDate: str(payload["expiryDate"]) } : {}),
            reviewer: account.name,
            reviewedAt: now,
          },
    );
    const eligible = isRiderDispatchEligible(rider).eligible;
    rider.verificationStatus = eligible ? "approved" : nextStatus === "rejected" ? "rejected" : "pending";
    pushHist(`Document ${docType} → ${nextStatus}`, reason || undefined);
    return `Document marked ${nextStatus} (dispatch eligible: ${eligible ? "Yes" : "No"})`;
  }

  if (mode === "vehicle_add") {
    const brandModel = str(c.name ?? payload["brandModel"]);
    const plateNumber = str(payload["plateNumber"]);
    if (!brandModel || !plateNumber) throw new Error("Brand/model and plate number are required.");
    const vTypeRaw = str(payload["type"], "motorcycle");
    const vType: RiderVehicle["type"] =
      vTypeRaw === "bicycle" || vTypeRaw === "car" || vTypeRaw === "other" ? vTypeRaw : "motorcycle";
    const current = getEffectiveRiderVehicles(rider);
    const nextVeh: RiderVehicle = {
      id: createId("veh"),
      type: vType,
      brandModel,
      plateNumber,
      color: str(payload["color"]),
      active: false, // Must explicitly activate; guarantees only one active vehicle.
      verified: false,
      addedAt: now,
    };
    rider.vehicles = [...current, nextVeh];
    pushHist("Vehicle added", `${brandModel} (${plateNumber})`);
    return `Vehicle "${brandModel}" added (demo)`;
  }

  if (mode === "vehicle_activate") {
    const vehId = str(payload["vehicleId"]);
    const current = getEffectiveRiderVehicles(rider);
    if (!current.some((v) => v.id === vehId)) throw new Error("Vehicle not found.");
    // Enforces strictly ONE active vehicle at a time.
    rider.vehicles = current.map((v) => ({ ...v, active: v.id === vehId }));
    pushHist("Active vehicle switched", vehId);
    return "Active vehicle switched (only one active at a time)";
  }

  if (mode === "note") {
    const text = str(c.message);
    if (!text) throw new Error("Enter an internal note.");
    rider.notes = [{ id: createId("rnote"), author: account.name, text, createdAt: now }, ...(rider.notes ?? [])];
    pushHist("Internal note added", text.slice(0, 60));
    return "Internal rider note saved (demo)";
  }

  if (mode === "reset_password" || mode === "revoke_sessions") {
    rider.securityEvents = [
      { id: createId("rsec"), label: mode === "reset_password" ? "Password reset logged (demo)" : "Sessions revoked (demo)", actor: account.name, timestamp: now },
      ...(rider.securityEvents ?? []),
    ];
    pushHist(`Security action: ${mode}`);
    return mode === "reset_password" ? "Password reset logged locally (demo)" : "Active sessions revoked locally (demo)";
  }

  throw new Error("Unsupported rider action.");
}
