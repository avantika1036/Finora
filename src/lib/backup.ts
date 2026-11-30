import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from "expo-crypto";
import { File, Paths } from "expo-file-system";
import * as DocumentPicker from "expo-document-picker";
import * as Sharing from "expo-sharing";
import { Data } from "../types";
import { base64ToUtf8, utf8ToBase64 } from "./secureData";
import { dateKey } from "./format";
import { deleteStoredReceipt, readStoredReceiptPayload, restoreReceiptPayload } from "./receipts";

const BACKUP_FORMAT = "FINORA_ENCRYPTED_BACKUP";
const BACKUP_VERSION = 2;

type BackupEnvelope = { format: typeof BACKUP_FORMAT; version: number; createdAt: string; cipher: string };
type BackupPayload = { app: "Finora"; data: Data; receipts: { txnId: string; payload: { name: string; mimeType: string; base64: string; size: number } }[] };

function isDataShape(value: any): value is Data {
  return !!value && Array.isArray(value.accounts) && Array.isArray(value.txns) &&
    Array.isArray(value.categories) && Array.isArray(value.recurring) &&
    Array.isArray(value.budgets) && Array.isArray(value.goals) && typeof value.currency === "string";
}

export async function createEncryptedBackup(data: Data): Promise<string> {
  const receipts: BackupPayload["receipts"] = [];
  for (const txn of data.txns) {
    if (!txn.receipt?.uri) continue;
    receipts.push({ txnId: txn.id, payload: await readStoredReceiptPayload(txn.receipt.uri) });
  }
  const key = (await AESEncryptionKey.generate(256)) as AESEncryptionKey;
  const recoveryKey = await key.encoded("hex");
  const payload: BackupPayload = { app: "Finora", data, receipts };
  const sealed = await aesEncryptAsync(utf8ToBase64(JSON.stringify(payload)), key);
  const cipher = await sealed.combined("base64");
  const envelope: BackupEnvelope = { format: BACKUP_FORMAT, version: BACKUP_VERSION, createdAt: new Date().toISOString(), cipher: cipher as string };
  const fileName = `finora-backup-${dateKey(new Date())}.finora`;
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  await file.write(JSON.stringify(envelope, null, 2));
  if (!(await Sharing.isAvailableAsync())) throw new Error("File sharing is not available on this device. Your backup file was created in the app cache.");
  await Sharing.shareAsync(file.uri, { mimeType: "application/json", dialogTitle: "Save your encrypted Finora backup", UTI: "public.json" });
  return recoveryKey;
}

export type DecryptedBackup = { data: Data; receipts: BackupPayload["receipts"] };

/** Decrypts and validates a portable backup without touching the current device's vault key. */
export async function selectAndDecryptBackup(recoveryKey: string): Promise<DecryptedBackup | null> {
  if (!/^[0-9a-fA-F]{64}$/.test(recoveryKey.trim())) throw new Error("Enter the 64-character recovery key saved when the backup was created.");
  const picked = await DocumentPicker.getDocumentAsync({ type: ["application/json", "application/octet-stream", "*/*"], copyToCacheDirectory: true, multiple: false });
  if (picked.canceled || !picked.assets?.[0]) return null;
  const file = new File(picked.assets[0].uri);
  const envelope = JSON.parse(file.textSync()) as BackupEnvelope;
  if (envelope.format !== BACKUP_FORMAT || ![1, 2].includes(envelope.version) || typeof envelope.cipher !== "string") {
    throw new Error("This file is not a supported Finora encrypted backup.");
  }
  const key = (await AESEncryptionKey.import(recoveryKey.trim(), "hex")) as AESEncryptionKey;
  const sealed = AESSealedData.fromCombined(envelope.cipher);
  const plaintext = await aesDecryptAsync(sealed, key, { output: "base64" });
  if (typeof plaintext !== "string") throw new Error("The backup could not be decrypted.");
  const decoded = JSON.parse(base64ToUtf8(plaintext));
  const payload = decoded?.app === "Finora" ? decoded : { app: decoded?.app, data: decoded?.data, receipts: [] };
  if (payload.app !== "Finora" || !isDataShape(payload.data)) throw new Error("The backup contents are invalid or incomplete.");
  const receipts: BackupPayload["receipts"] = [];
  if (Array.isArray(payload.receipts)) payload.receipts.forEach((item: any) => {
    if (typeof item?.txnId === "string" && typeof item?.payload?.base64 === "string" && typeof item?.payload?.mimeType === "string") receipts.push(item);
  });
  return { data: payload.data as Data, receipts };
}

/** Re-encrypts embedded receipts under the current device key and replaces backup-only file paths. */
export async function restoreBackupReceipts(data: Data, receipts: BackupPayload["receipts"]): Promise<Data> {
  const restoredData: Data = { ...data, txns: data.txns.map((txn) => ({ ...txn })) };
  const receiptsByTxn = new Map<string, BackupPayload["receipts"][number]["payload"]>();
  const createdUris: string[] = [];
  receipts.forEach((item) => receiptsByTxn.set(item.txnId, item.payload));
  try {
    for (const txn of restoredData.txns) {
      if (!txn.receipt) continue;
      const receiptPayload = receiptsByTxn.get(txn.id);
      if (!receiptPayload) { txn.receipt = undefined; continue; }
      const uri = await restoreReceiptPayload(receiptPayload);
      createdUris.push(uri);
      txn.receipt = { ...txn.receipt, uri };
    }
    return restoredData;
  } catch (error) {
    // A partial restore must not leave encrypted orphan files behind.
    await Promise.all(createdUris.map((uri) => deleteStoredReceipt(uri)));
    throw error;
  }
}

/** Standard restore for a device whose existing vault key is still available. */
export async function pickAndDecryptBackup(recoveryKey: string): Promise<Data | null> {
  const backup = await selectAndDecryptBackup(recoveryKey);
  if (!backup) return null;
  return restoreBackupReceipts(backup.data, backup.receipts);
}
