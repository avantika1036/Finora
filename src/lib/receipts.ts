import * as DocumentPicker from "expo-document-picker";
import { Directory, File, Paths } from "expo-file-system";
import { ReceiptAttachment } from "../types";
import { decryptVaultJson, encryptVaultJson } from "./secureData";
import { uid } from "./format";

type ReceiptPayload = { name: string; mimeType: string; base64: string; size: number };
const MAX_RECEIPT_BYTES = 12 * 1024 * 1024;

function receiptDirectory() {
  const directory = new Directory(Paths.document, "finora-receipts");
  if (!directory.exists) directory.create({ intermediates: true });
  return directory;
}

function extensionFor(name: string, mimeType: string) {
  const fromName = name.match(/\.([a-z0-9]{2,6})$/i)?.[1]?.toLowerCase();
  if (fromName) return `.${fromName}`;
  if (mimeType === "application/pdf") return ".pdf";
  if (mimeType === "image/png") return ".png";
  if (mimeType === "image/webp") return ".webp";
  return ".jpg";
}

async function storeEncryptedPayload(payload: ReceiptPayload) {
  const directory = receiptDirectory();
  const file = new File(directory, `receipt-${uid()}.enc`);
  file.create();
  await file.write(await encryptVaultJson(JSON.stringify(payload)));
  return file.uri;
}

export async function chooseAndStoreReceipt(): Promise<ReceiptAttachment | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ["image/*", "application/pdf"],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || !result.assets?.[0]) return null;
  const asset = result.assets[0];
  const source = new File(asset.uri);
  const size = Number(asset.size ?? source.size ?? 0);
  if (size > MAX_RECEIPT_BYTES) throw new Error("Choose a receipt smaller than 12 MB.");
  const payload: ReceiptPayload = {
    name: asset.name || `receipt${extensionFor("", asset.mimeType || source.type)}`,
    mimeType: asset.mimeType || source.type || "application/octet-stream",
    base64: await source.base64(),
    size,
  };
  const uri = await storeEncryptedPayload(payload);
  return { uri, name: payload.name, mimeType: payload.mimeType, size: payload.size };
}

export async function readStoredReceiptPayload(uri: string): Promise<ReceiptPayload> {
  const encryptedFile = new File(uri);
  if (!encryptedFile.exists) throw new Error("This receipt file is missing. Restore it from an encrypted backup if you have one.");
  const decoded = JSON.parse(await decryptVaultJson(await encryptedFile.text())) as ReceiptPayload;
  if (!decoded || typeof decoded.base64 !== "string" || typeof decoded.mimeType !== "string") {
    throw new Error("This receipt attachment is damaged or unsupported.");
  }
  return decoded;
}

export async function previewStoredReceipt(receipt: ReceiptAttachment): Promise<void> {
  const payload = await readStoredReceiptPayload(receipt.uri);
  const preview = new File(Paths.cache, `finora-receipt-preview-${uid()}${extensionFor(payload.name, payload.mimeType)}`);
  preview.create();
  await preview.write(payload.base64, { encoding: "base64" });
  await preview.preview({ title: payload.name, mimeType: payload.mimeType });
}

export async function deleteStoredReceipt(uri?: string) {
  if (!uri) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // A missing orphaned file should not prevent a financial transaction from being saved/deleted.
  }
}

/** Re-encrypts a receipt with this device's vault key after restoring a portable backup. */
export async function restoreReceiptPayload(payload: ReceiptPayload): Promise<string> {
  return storeEncryptedPayload(payload);
}

/** Remove the private receipt directory when the user erases all finance data. */
export async function deleteAllStoredReceipts() {
  try {
    const directory = new Directory(Paths.document, "finora-receipts");
    if (directory.exists) directory.delete();
  } catch {
    // Deleting the ledger must not fail because an orphaned attachment is unavailable.
  }
}
