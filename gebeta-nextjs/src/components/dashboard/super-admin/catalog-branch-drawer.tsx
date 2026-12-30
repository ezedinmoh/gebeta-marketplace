import { useState } from "react";
import type { Product, Vendor } from "@/lib/catalog";
import { formatPrice } from "@/lib/catalog";
import {
  getEffectiveBranches,
  getProductAvailabilityForBranch,
} from "@/services/dashboard/business-rules";
import { useDashboardMutation } from "../hooks";
import { DetailDrawer, InlineNotice, LoadingButton, SectionPanel } from "./ui";

export function CatalogBranchAvailabilityDrawer({
  product,
  vendor,
  onClose,
}: {
  product: Product;
  vendor: Vendor;
  onClose: () => void;
}) {
  const mutation = useDashboardMutation();
  const branches = getEffectiveBranches(vendor);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<
    Record<string, { availability: "available" | "unavailable" | "out_of_stock"; price: string; prepMinutes: string }>
  >(() =>
    Object.fromEntries(
      branches.map((b) => {
        const setting = product.branchSettings?.[b.id];
        return [
          b.id,
          {
            availability: getProductAvailabilityForBranch(product, b.id),
            price: setting?.price !== undefined ? String(setting.price) : "",
            prepMinutes: setting?.prepMinutes !== undefined ? String(setting.prepMinutes) : "",
          },
        ];
      }),
    ),
  );

  async function saveBranch(branchId: string) {
    const d = drafts[branchId];
    if (!d) return;
    setSavingId(branchId);
    try {
      await mutation.mutateAsync({
        resource: "products",
        action: "update",
        id: product.id,
        value: "branch_config",
        payload: {
          branchId,
          availability: d.availability,
          ...(d.price !== "" ? { price: Number(d.price) } : {}),
          ...(d.prepMinutes !== "" ? { prepMinutes: Number(d.prepMinutes) } : {}),
        },
      });
    } finally {
      setSavingId(null);
    }
  }

  return (
    <DetailDrawer
      title={`Branch settings · ${product.name}`}
      eyebrow={`${vendor.name} · GLOBAL BASE ${formatPrice(product.price)}`}
      onClose={onClose}
      footer={<button type="button" className="gd-secondary" onClick={onClose}>Done</button>}
    >
      <div className="gd-sa-page-stack">
        <InlineNotice tone="info">
          Leave branch price blank to inherit the global base price ({formatPrice(product.price)}). Changes to one branch never affect other branches.
        </InlineNotice>
        {branches.map((branch) => {
          const d = drafts[branch.id]!;
          return (
            <SectionPanel key={branch.id} title={branch.name} description={`${branch.zone} · ${branch.address}`}>
              <div className="gd-sa-form-grid">
                <label>Availability
                  <select
                    value={d.availability}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v === "available" || v === "unavailable" || v === "out_of_stock") {
                        setDrafts((prev) => ({ ...prev, [branch.id]: { ...d, availability: v } }));
                      }
                    }}
                  >
                    <option value="available">Available</option>
                    <option value="unavailable">Unavailable</option>
                    <option value="out_of_stock">Out of stock</option>
                  </select>
                </label>
                <label>Branch price override (ETB)
                  <input
                    type="number"
                    min={1}
                    placeholder={`${product.price} (global)`}
                    value={d.price}
                    onChange={(e) => setDrafts((prev) => ({ ...prev, [branch.id]: { ...d, price: e.target.value } }))}
                  />
                </label>
                <label>Branch prep time (min)
                  <input
                    type="number"
                    min={5}
                    placeholder="Global default"
                    value={d.prepMinutes}
                    onChange={(e) => setDrafts((prev) => ({ ...prev, [branch.id]: { ...d, prepMinutes: e.target.value } }))}
                  />
                </label>
                <div className="gd-sa-span-2">
                  <LoadingButton className="gd-primary" pending={savingId === branch.id} onClick={() => void saveBranch(branch.id)}>
                    Save {branch.name}
                  </LoadingButton>
                </div>
              </div>
            </SectionPanel>
          );
        })}
      </div>
    </DetailDrawer>
  );
}
