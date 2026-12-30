import { useState } from "react";
import type { Vendor } from "@/lib/catalog";
import {
  BUSINESS_CATEGORIES,
  OPERATING_DAYS,
  getStorefrontStatus,
} from "@/services/dashboard/business-rules";
import { useDashboardMutation } from "../hooks";
import { ModalDialog, StepProgress } from "./controls";
import { DetailList } from "./page-utils";
import { InlineNotice, LoadingButton } from "./ui";
export {
  ManageOwnerDialog,
  ChangeBusinessStatusDialog,
  BusinessNoteDialog,
} from "./business-account-dialogs";

const COVER_PRESETS = [
  { label: "Habesha Kitchen", value: "/assets/store-habesha.webp" },
  { label: "Fresh Press", value: "/assets/store-fresh-press.webp" },
  { label: "Burger House", value: "/assets/store-burger.webp" },
  { label: "Slice & Co.", value: "/assets/store-slice.webp" },
  { label: "Kaffa Roasters", value: "/assets/store-kaffa.webp" },
  { label: "Sweet Addis", value: "/assets/store-sweet.webp" },
];

export function AddBusinessWizard({
  defaultCommission,
  zones,
  onClose,
}: {
  defaultCommission: number;
  zones: string[];
  onClose: () => void;
}) {
  const mutation = useDashboardMutation();
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>(BUSINESS_CATEGORIES[0]);
  const [cuisineType, setCuisineType] = useState("");
  const [regNumber, setRegNumber] = useState("");
  const [description, setDescription] = useState("");
  const [cover, setCover] = useState(COVER_PRESETS[0]!.value);
  const [city, setCity] = useState("Addis Ababa");
  const [subCity, setSubCity] = useState("Bole");
  const [address, setAddress] = useState("");
  const [zone, setZone] = useState(zones[0] ?? "Bole");
  const [hours, setHours] = useState("08:00–21:00");
  const [days, setDays] = useState<string[]>([...OPERATING_DAYS]);
  const [minOrder, setMinOrder] = useState("100");
  const [prepMinutes, setPrepMinutes] = useState("20");
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [branchName, setBranchName] = useState("");
  const [branchPhone, setBranchPhone] = useState("");

  const dirty = Boolean(name || ownerName || ownerPhone || description);

  function toggleDay(day: string) {
    setDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  }

  function nextStep() {
    setError("");
    if (step === 0 && name.trim().length < 2) {
      setError("Enter a business name (at least 2 characters).");
      return;
    }
    if (step === 1 && !subCity.trim()) {
      setError("Enter a sub-city or district.");
      return;
    }
    if (step === 2) {
      if (!ownerName.trim() || !ownerPhone.trim()) {
        setError("Owner full name and phone number are required.");
        return;
      }
    }
    setStep((s) => Math.min(3, s + 1));
  }

  async function submit(saveDraft = false) {
    setError("");
    if (name.trim().length < 2) {
      setError("Enter a business name (at least 2 characters) before saving.");
      return;
    }
    try {
      await mutation.mutateAsync({
        resource: "businesses",
        action: "create",
        name: name.trim(),
        message: description.trim(),
        payload: {
          category,
          cuisineType,
          registrationNumber: regNumber,
          cover,
          city,
          subCity,
          address: address || `${subCity}, ${city}`,
          location: subCity ? `${subCity}, ${city}` : city,
          zone,
          branchName: branchName.trim() || `${name.trim()} — Main Branch`,
          branchAddress: address || `${subCity}, ${city}`,
          branchPhone: branchPhone.trim() || ownerPhone.trim(),
          hours,
          operatingDays: days.join(","),
          minOrderAmount: Number(minOrder) || 0,
          prepMinutes: Number(prepMinutes) || 20,
          ownerName: ownerName.trim(),
          ownerEmail: ownerEmail.trim(),
          ownerPhone: ownerPhone.trim(),
          saveDraft,
        },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not register business.");
    }
  }

  return (
    <ModalDialog
      title="Add Business"
      description="Register a new partner business locally in this demo workspace."
      size="wide"
      dirty={dirty}
      pending={mutation.isPending}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="gd-secondary"
            disabled={mutation.isPending}
            onClick={() => (step === 0 ? onClose() : setStep((s) => s - 1))}
          >
            {step === 0 ? "Cancel" : "Back"}
          </button>
          <button
            type="button"
            className="gd-secondary"
            disabled={mutation.isPending || name.trim().length < 2}
            onClick={() => void submit(true)}
          >
            Save draft
          </button>
          {step < 3 ? (
            <button type="button" className="gd-primary" onClick={nextStep}>
              Continue
            </button>
          ) : (
            <LoadingButton className="gd-primary" pending={mutation.isPending} onClick={() => void submit(false)}>
              Register (pending review)
            </LoadingButton>
          )}
        </>
      }
    >
      <div className="gd-sa-form-stack">
        <StepProgress
          steps={["Business info", "Initial branch & hours", "Owner details", "Review"]}
          currentStep={step}
        />
        {error && <InlineNotice tone="danger">{error}</InlineNotice>}
        {step === 0 && (
          <div className="gd-sa-form-grid">
            <label>
              Business name *
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Liyu Cafe" />
            </label>
            <label>
              Category
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                {BUSINESS_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Cuisine / specialty
              <input value={cuisineType} onChange={(e) => setCuisineType(e.target.value)} placeholder="e.g. Ethiopian, Coffee" />
            </label>
            <label>
              Registration number
              <input value={regNumber} onChange={(e) => setRegNumber(e.target.value)} placeholder="Auto-generated if blank" />
            </label>
            <label>
              Cover artwork (demo preset)
              <select value={cover} onChange={(e) => setCover(e.target.value)}>
                {COVER_PRESETS.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </select>
            </label>
            <label className="gd-sa-span-2">
              Description
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short storefront description..." />
            </label>
          </div>
        )}
        {step === 1 && (
          <div className="gd-sa-form-grid">
            <label className="gd-sa-span-2">
              Initial branch name
              <input value={branchName} onChange={(e) => setBranchName(e.target.value)} placeholder="Defaults to Main Branch" />
            </label>
            <label>
              Branch phone
              <input value={branchPhone} onChange={(e) => setBranchPhone(e.target.value)} placeholder="+251 9..." />
            </label>
            <label>
              City
              <input value={city} onChange={(e) => setCity(e.target.value)} />
            </label>
            <label>
              Sub-city / district *
              <input value={subCity} onChange={(e) => setSubCity(e.target.value)} placeholder="e.g. Bole" />
            </label>
            <label className="gd-sa-span-2">
              Street address
              <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street or landmark" />
            </label>
            <label>
              Delivery zone
              <select value={zone} onChange={(e) => setZone(e.target.value)}>
                {(zones.length ? zones : ["Bole", "Kazanchis", "Piassa", "CMC"]).map((z) => (
                  <option key={z} value={z}>{z}</option>
                ))}
              </select>
            </label>
            <label>
              Operating hours
              <input value={hours} onChange={(e) => setHours(e.target.value)} placeholder="08:00–21:00" />
            </label>
            <label>
              Minimum order (ETB)
              <input type="number" min={0} value={minOrder} onChange={(e) => setMinOrder(e.target.value)} />
            </label>
            <label>
              Avg. prep time (min)
              <input type="number" min={5} value={prepMinutes} onChange={(e) => setPrepMinutes(e.target.value)} />
            </label>
            <div className="gd-sa-span-2">
              <small className="gd-sa-field-label">Operating days</small>
              <div className="gd-sa-day-row">
                {OPERATING_DAYS.map((day) => (
                  <button
                    type="button"
                    key={day}
                    className={`gd-sa-day-chip ${days.includes(day) ? "is-on" : ""}`}
                    onClick={() => toggleDay(day)}
                  >
                    {day}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
        {step === 2 && (
          <div className="gd-sa-form-grid">
            <label>
              Owner full name *
              <input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} />
            </label>
            <label>
              Owner phone *
              <input value={ownerPhone} onChange={(e) => setOwnerPhone(e.target.value)} placeholder="+251 9..." />
            </label>
            <label>
              Owner email
              <input type="email" value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} placeholder="owner@example.demo" />
            </label>
            <label>
              Commission (global platform rate)
              <input readOnly value={`${defaultCommission}% (inherited)`} />
            </label>
            <div className="gd-sa-span-2">
              <InlineNotice tone="info">
                Direct registration still requires legal verification review before the storefront becomes publicly operational.
              </InlineNotice>
            </div>
          </div>
        )}
        {step === 3 && (
          <>
            <DetailList
              items={[
                ["Business name", name],
                ["Category", category],
                ["Initial branch", branchName.trim() || `${name} — Main Branch`],
                ["Location", `${subCity}, ${city}`],
                ["Zone", zone],
                ["Hours", `${hours} (${days.join(", ") || "None"})`],
                ["Owner", `${ownerName} · ${ownerPhone}`],
                ["Commission", `${defaultCommission}% (global platform rate)`],
                ["Initial status", "Pending verification · Closed"],
              ]}
            />
            <InlineNotice tone="info">
              Creates a local demo business record only. No owner login email or external verification is sent.
            </InlineNotice>
          </>
        )}
      </div>
    </ModalDialog>
  );
}

export function EditBusinessDialog({
  vendor,
  zones,
  onClose,
}: {
  vendor: Vendor;
  zones: string[];
  onClose: () => void;
}) {
  const mutation = useDashboardMutation();
  const [name, setName] = useState(vendor.name);
  const [category, setCategory] = useState(vendor.category);
  const [cuisineType, setCuisineType] = useState(vendor.cuisineType ?? "");
  const [regNumber, setRegNumber] = useState(vendor.registrationNumber ?? "");
  const [description, setDescription] = useState(vendor.description);
  const [cover, setCover] = useState(vendor.cover ?? COVER_PRESETS[0]!.value);
  const [city, setCity] = useState(vendor.city ?? "Addis Ababa");
  const [subCity, setSubCity] = useState(vendor.subCity ?? "");
  const [address, setAddress] = useState(vendor.address ?? vendor.location);
  const [zone, setZone] = useState(vendor.zone ?? zones[0] ?? "Bole");
  const [phone, setPhone] = useState(vendor.phone ?? "");
  const [email, setEmail] = useState(vendor.email ?? "");
  const [hours, setHours] = useState(vendor.hours);
  const [holidayNote, setHolidayNote] = useState(vendor.holidayNote ?? "");
  const [minOrder, setMinOrder] = useState(String(vendor.minOrderAmount ?? 100));
  const [prepMinutes, setPrepMinutes] = useState(String(vendor.prepMinutes ?? 20));
  const [storefrontVisible, setStorefrontVisible] = useState(getStorefrontStatus(vendor) === "published");
  const [featured, setFeatured] = useState(Boolean(vendor.featured));
  const [autoAccept, setAutoAccept] = useState(Boolean(vendor.autoAccept));
  const [error, setError] = useState("");

  async function save() {
    if (name.trim().length < 2) {
      setError("Business name must be at least 2 characters.");
      return;
    }
    try {
      await mutation.mutateAsync({
        resource: "businesses",
        action: "update",
        id: vendor.id,
        value: "edit_profile",
        name: name.trim(),
        message: description.trim(),
        payload: {
          category,
          cuisineType,
          registrationNumber: regNumber,
          cover,
          city,
          subCity,
          address,
          location: subCity ? `${subCity}, ${city}` : address || vendor.location,
          zone,
          phone,
          email,
          hours,
          holidayNote,
          minOrderAmount: Number(minOrder) || 0,
          prepMinutes: Number(prepMinutes) || 20,
          storefrontVisible,
          featured,
          autoAccept,
        },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save changes.");
    }
  }

  return (
    <ModalDialog
      title={`Edit ${vendor.name}`}
      description="Update public profile, location, operating schedule, and settings."
      size="wide"
      dirty
      pending={mutation.isPending}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="gd-secondary" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </button>
          <LoadingButton className="gd-primary" pending={mutation.isPending} onClick={() => void save()}>
            Save changes
          </LoadingButton>
        </>
      }
    >
      <div className="gd-sa-form-grid">
        {error && <div className="gd-sa-span-2"><InlineNotice tone="danger">{error}</InlineNotice></div>}
        <label>Business name<input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>Category<input value={category} onChange={(e) => setCategory(e.target.value)} /></label>
        <label>Cuisine type<input value={cuisineType} onChange={(e) => setCuisineType(e.target.value)} /></label>
        <label>Registration number<input value={regNumber} onChange={(e) => setRegNumber(e.target.value)} /></label>
        <label>Phone<input value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
        <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>City<input value={city} onChange={(e) => setCity(e.target.value)} /></label>
        <label>Sub-city / district<input value={subCity} onChange={(e) => setSubCity(e.target.value)} /></label>
        <label>Address<input value={address} onChange={(e) => setAddress(e.target.value)} /></label>
        <label>Delivery zone<input value={zone} onChange={(e) => setZone(e.target.value)} /></label>
        <label>Opening hours<input value={hours} onChange={(e) => setHours(e.target.value)} /></label>
        <label>Cover image preset
          <select value={cover} onChange={(e) => setCover(e.target.value)}>
            {COVER_PRESETS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </label>
        <label>Min. order (ETB)<input type="number" min={0} value={minOrder} onChange={(e) => setMinOrder(e.target.value)} /></label>
        <label>Prep time (min)<input type="number" min={5} value={prepMinutes} onChange={(e) => setPrepMinutes(e.target.value)} /></label>
        <label className="gd-sa-span-2">Holiday / closure schedule note<input value={holidayNote} onChange={(e) => setHolidayNote(e.target.value)} /></label>
        <label className="gd-sa-span-2">Description<textarea value={description} onChange={(e) => setDescription(e.target.value)} /></label>
        <label className="gd-sa-check-row"><input type="checkbox" checked={storefrontVisible} onChange={(e) => setStorefrontVisible(e.target.checked)} /><span>Visible on storefront</span></label>
        <label className="gd-sa-check-row"><input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} /><span>Featured business</span></label>
        <label className="gd-sa-check-row"><input type="checkbox" checked={autoAccept} onChange={(e) => setAutoAccept(e.target.checked)} /><span>Auto-accept orders (demo flag)</span></label>
      </div>
    </ModalDialog>
  );
}
