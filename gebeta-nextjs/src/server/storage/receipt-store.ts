import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
/**
 * Local filesystem receipt storage (audit decision D10). Files live under a
 * gitignored private directory; only metadata (path, mime, size) is stored in Prisma.
 */
const RECEIPT_DIR = process.env.GEBETA_RECEIPT_DIR ?? path.join(process.cwd(), "private", "receipts");
const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "application/pdf": "pdf",
};
export function receiptExtension(mimeType: string): string {
  const extension = EXTENSIONS[mimeType];
  if (!extension) throw new Error(`Unsupported receipt type ${mimeType}.`);
  return extension;
}
export async function saveReceipt(paymentId: string, bytes: Uint8Array, mimeType: string): Promise<string> {
  await fs.mkdir(RECEIPT_DIR, { recursive: true });
  const fileName = `${paymentId}-${crypto.randomBytes(4).toString("hex")}.${receiptExtension(mimeType)}`;
  await fs.writeFile(path.join(RECEIPT_DIR, fileName), bytes);
  return `private/receipts/${fileName}`;
}
