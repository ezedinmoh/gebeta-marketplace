import { updateAppData } from "../app-store";
import { createId } from "../storage";
import type { Account, Rider, RiderVehicle } from "../types";
import type { Command } from "./actions";

const str = (v: unknown, fallback = "") => (typeof v === "string" ? v.trim() : fallback);

function findRider(d: Parameters<Parameters<typeof updateAppData>[0]>[0], accountId: string): Rider | undefined {
  return [...d.riders, ...d.superAdmin.riders].find((r) => r.accountId === accountId);
}

function pushRiderAudit(rider: Rider, actor: string, action: string, detail?: string) {
  rider.history = [
    {
      id: createId("rh"),
      action,
      actor,
      ...(detail ? { detail } : {}),
      timestamp: new Date().toISOString(),
    },
    ...(rider.history ?? []),
  ].slice(0, 60);
}

export function handleRiderSettingsCommand(account: Account, c: Command): { message: string } {
  const mode = c.value ?? "";
  const payload = c.payload ?? {};
  const now = new Date().toISOString();
  let message = "Settings updated.";

  updateAppData((d) => {
    const rider = findRider(d, account.id);
    if (!rider) throw new Error("Rider profile not found.");

    if (mode === "rider_profile_save") {
      const name = str(payload["name"] ?? c.name, rider.name);
      if (name.length < 2) throw new Error("Enter a valid full name.");
      const email = str(payload["email"], rider.email);
      const phone = str(payload["phone"], rider.phone);
      const address = str(payload["address"], rider.address ?? "");
      const emergencyContact = str(payload["emergencyContact"], rider.emergencyContact ?? "");

      // Permitted profile updates NEVER change verificationStatus or legal identity docs.
      rider.name = name;
      rider.email = email;
      rider.phone = phone;
      rider.address = address;
      rider.emergencyContact = emergencyContact;
      const acc = d.accounts.find((a) => a.id === account.id);
      if (acc) {
        acc.name = name;
        if (email) acc.email = email;
        if (phone) acc.phone = phone;
      }
      pushRiderAudit(rider, account.name, "Personal profile updated", "Identity verification unchanged");
      message = "Profile saved (legal identity verification remains Gebeta-controlled).";
      return;
    }

    if (mode === "rider_vehicle_request") {
      const rawType = str(payload["type"], "motorcycle");
      const type: RiderVehicle["type"] =
        rawType === "bicycle" || rawType === "car" || rawType === "other" ? rawType : "motorcycle";
      const brandModel = str(payload["brandModel"]);
      const plateNumber = str(payload["plateNumber"]);
      if (brandModel.length < 2 || plateNumber.length < 3) {
        throw new Error("Enter vehicle model and registration plate number.");
      }
      const next: RiderVehicle = {
        id: createId("veh"),
        type,
        brandModel,
        plateNumber: plateNumber.toUpperCase(),
        active: false,
        verified: false, // Always requires Gebeta Admin verification!
        addedAt: now,
      };
      rider.vehicles = [...(rider.vehicles ?? []), next];
      pushRiderAudit(rider, account.name, "Vehicle verification requested", `${brandModel} (${next.plateNumber})`);
      message = `Vehicle "${brandModel}" submitted for Gebeta Admin verification.`;
      return;
    }

    if (mode === "rider_vehicle_activate") {
      const vehicleId = str(payload["vehicleId"] ?? c.id);
      const vehicles = rider.vehicles ?? [];
      const target = vehicles.find((v) => v.id === vehicleId);
      if (!target) throw new Error("Vehicle not found.");
      if (!target.verified) {
        throw new Error("Only Gebeta-verified vehicles can be activated.");
      }
      rider.vehicles = vehicles.map((v) => ({ ...v, active: v.id === vehicleId }));
      pushRiderAudit(rider, account.name, "Active vehicle switched", `${target.brandModel} (${target.plateNumber})`);
      message = `Active vehicle set to ${target.brandModel} (${target.plateNumber}).`;
      return;
    }

    if (mode === "rider_zone_request") {
      const requestedZone = str(payload["zone"]);
      const reason = str(payload["reason"]);
      if (!requestedZone || reason.length < 5) {
        throw new Error("Specify the requested zone and a short reason.");
      }
      // Does NOT mutate authorized rider.zones — routes through admin ticket review!
      d.supportTickets.unshift({
        id: createId("tkt"),
        accountId: account.id,
        shopId: "",
        subject: `Zone change request: ${requestedZone}`,
        status: "open",
        priority: "normal",
        date: now,
        demo: false,
        tags: ["zone-change-request", "rider"],
        messages: [
          {
            id: createId("msg"),
            sender: account.name,
            body: `Requested zone: ${requestedZone}. Current zone(s): ${(rider.zones ?? [rider.zone]).join(", ")}. Reason: ${reason}`,
            date: now,
          },
        ],
      });
      pushRiderAudit(rider, account.name, "Zone change requested", requestedZone);
      message = `Zone change request for "${requestedZone}" submitted to Gebeta Admin.`;
      return;
    }

    if (mode === "rider_support_ticket") {
      const category = str(payload["category"], "General");
      const subject = str(payload["subject"]);
      const description = str(payload["description"] ?? c.message);
      if (subject.length < 3 || description.length < 5) {
        throw new Error("Enter a subject and description for your support ticket.");
      }
      d.supportTickets.unshift({
        id: createId("tkt"),
        accountId: account.id,
        shopId: "",
        subject: `[${category}] ${subject}`,
        status: "open",
        priority: category === "Account" ? "high" : "normal",
        date: now,
        demo: false,
        tags: ["rider-support", category.toLowerCase()],
        messages: [{ id: createId("msg"), sender: account.name, body: description, date: now }],
      });
      message = "Support ticket submitted.";
      return;
    }

    if (mode === "rider_deactivate_request") {
      const reason = str(payload["reason"]);
      const explanation = str(payload["explanation"]);
      if (reason.length < 3) throw new Error("Select a reason for deactivation.");
      const unresolved = [...d.orders, ...d.superAdmin.orders].filter(
        (o) => o.rider_id === rider.id && ["accepted", "ready", "picked_up"].includes(o.status),
      );
      if (unresolved.length > 0) {
        throw new Error(
          `Complete or resolve your ${unresolved.length} active delivery(ies) before requesting account deactivation.`,
        );
      }
      d.supportTickets.unshift({
        id: createId("tkt"),
        accountId: account.id,
        shopId: "",
        subject: `Account deactivation request: ${reason}`,
        status: "open",
        priority: "high",
        date: now,
        demo: false,
        tags: ["account-deactivation-request", "rider"],
        messages: [
          {
            id: createId("msg"),
            sender: account.name,
            body: `Reason: ${reason}.${explanation ? ` Details: ${explanation}` : ""}`,
            date: now,
          },
        ],
      });
      pushRiderAudit(rider, account.name, "Account deactivation requested", reason);
      message = "Account deactivation request submitted for Gebeta review.";
      return;
    }

    if (mode === "rider_prefs_save") {
      const language = str(payload["language"], "English");
      if (language !== "English" && language !== "Amharic") {
        throw new Error("Supported languages are English and Amharic.");
      }
      const theme = str(payload["theme"], "system");
      pushRiderAudit(rider, account.name, "App preferences updated", `${language} · ${theme}`);
      message = `Preferences saved (${language}, ${theme} theme).`;
      return;
    }

    throw new Error("Unsupported rider settings action.");
  });

  return { message };
}
