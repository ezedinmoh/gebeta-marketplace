import type { Product } from "@/lib/catalog";
import { gebetaApi } from "@/lib/gebeta-api";
import { createId, readJson, writeJson } from "./storage";

export type ProductReview = {
  id: string;
  productId: string;
  rating: number;
  text: string;
  author: string;
  createdAt: string;
  sample?: boolean;
};

const sampleAuthors = ["Hanna M.", "Samuel T.", "Mahi K."];
const sampleNotes = [
  "Fresh, generous and carefully packed. I would order it again.",
  "The flavours were balanced and it arrived in good condition.",
  "A reliable local favourite. The portion and quality were just right.",
];

export function readProductReviews(productId: string): ProductReview[] {
  const stored = readJson<unknown>(`gebeta.reviews.${productId}`, []);
  if (!Array.isArray(stored)) return [];
  return stored.filter((review): review is ProductReview => {
    if (!review || typeof review !== "object") return false;
    const value: Record<string,unknown> = review;
    return typeof value["id"] === "string" && value["productId"] === productId && Number.isInteger(value["rating"]) && Number(value["rating"]) >= 1 && Number(value["rating"]) <= 5 && typeof value["text"] === "string" && typeof value["author"] === "string" && typeof value["createdAt"] === "string";
  }).toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function listProductReviews(product: Product, local = readProductReviews(product.id)): ProductReview[] {
  const samples = sampleAuthors.map((author, index) => ({
    id: `sample-${product.id}-${index}`,
    productId: product.id,
    rating: index === 2 ? 4 : 5,
    text: sampleNotes[index]!,
    author,
    createdAt: `2026-12-${String(12 - index).padStart(2, "0")}T10:00:00.000Z`,
    sample: true,
  }));
  return [...local, ...samples];
}

export function addProductReview(productId: string, rating: number, text: string, author = "Guest food lover"): ProductReview {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new Error("Choose a rating from 1 to 5 stars.");
  const clean = text.trim();
  if (clean.length < 5) throw new Error("Write at least 5 characters about your experience.");
  if (clean.length > 500) throw new Error("Keep your review under 500 characters.");
  const review: ProductReview = { id: createId("review"), productId, rating, text: clean, author: author.trim().slice(0, 60) || "Guest food lover", createdAt: new Date().toISOString() };
  const next = [review, ...readProductReviews(productId)];
  if (!writeJson(`gebeta.reviews.${productId}`, next)) throw new Error("Your review could not be saved. Check your settings and try again.");
  return review;
}

export function reviewSummary(product: Product, local = readProductReviews(product.id)) {
  const count = product.reviews + local.length;
  const total = product.rating * product.reviews + local.reduce((sum, review) => sum + review.rating, 0);
  const average = count ? total / count : 0;
  const breakdown = [5, 4, 3, 2, 1].map((stars) => {
    const baseShare = stars === 5 ? 0.68 : stars === 4 ? 0.23 : stars === 3 ? 0.06 : stars === 2 ? 0.02 : 0.01;
    const localCount = local.filter((review) => review.rating === stars).length;
    return { stars, count: Math.round(product.reviews * baseShare) + localCount };
  });
  return { average, count, breakdown };
}


export async function fetchApprovedProductReviews(productId: string): Promise<ProductReview[]> {
  const result = await gebetaApi.reviews.listApproved("product", productId);
  return (result.reviews as Array<{
    id: string;
    targetId: string;
    rating: number;
    text: string;
    authorId?: string;
    createdAt: string;
  }>).map((r) => ({
    id: r.id,
    productId: r.targetId,
    rating: r.rating,
    text: r.text,
    author: "Verified customer",
    createdAt: r.createdAt,
  }));
}

export async function submitProductReview(productId: string, rating: number, text: string) {
  return gebetaApi.reviews.submit({
    targetType: "product",
    targetId: productId,
    rating,
    text: text.trim(),
  });
}


export async function fetchApprovedShopReviews(shopId: string): Promise<ProductReview[]> {
  const result = await gebetaApi.reviews.listApproved("business", shopId);
  return (result.reviews as Array<{
    id: string;
    targetId: string;
    rating: number;
    text: string;
    createdAt: string;
  }>).map((r) => ({
    id: r.id,
    productId: r.targetId,
    rating: r.rating,
    text: r.text,
    author: "Verified customer",
    createdAt: r.createdAt,
  }));
}

export async function submitShopReview(shopId: string, rating: number, text: string) {
  return gebetaApi.reviews.submit({
    targetType: "business",
    targetId: shopId,
    rating,
    text: text.trim(),
  });
}
