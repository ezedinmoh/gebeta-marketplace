"use client";

import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useAppData } from "@/services/app-store";
import { CatalogProductEditorDrawer } from "@/components/dashboard/super-admin/catalog-product-editor";

export default function CatalogProductDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const data = useAppData();
  const id = Array.isArray(params?.id) ? (params.id[0] ?? "") : (params?.id ?? "");
  const product = [...data.products, ...data.superAdmin.products].find((p) => p.id === id);

  if (!product) {
    return (
      <section className="gd-sa-page" style={{ padding: 24 }}>
        <button
          type="button"
          className="gd-secondary"
          onClick={() => router.push("/dashboard/catalog")}
          style={{ display: "inline-flex", alignItems: "center", gap: 6, marginBottom: 16 }}
        >
          <ArrowLeft size={16} />
          <span>Back to Products &amp; Menu</span>
        </button>
        <h2>Product not found</h2>
        <p style={{ opacity: 0.7, marginTop: 6 }}>No product matches ID <code>{id}</code>.</p>
      </section>
    );
  }

  return (
    <CatalogProductEditorDrawer
      vendors={data.vendors}
      product={product}
      onClose={() => router.push("/dashboard/catalog")}
    />
  );
}
