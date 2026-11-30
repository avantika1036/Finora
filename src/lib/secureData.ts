import AsyncStorage from "@react-native-async-storage/async-storage";
import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from "expo-crypto";
import * as SecureStore from "expo-secure-store";

const DEVICE_KEY_ID = "finora.vault.key.v1";
export const ENCRYPTED_DATA_KEY = "finora.vault.data.v1";
export const LEGACY_FINORA_DATA_KEY = "finora.data.v1";

function getDeviceKey(create: boolean): Promise<AESEncryptionKey> {
  return (async () => {
    const stored = await SecureStore.getItemAsync(DEVICE_KEY_ID);
    if (stored) return (await AESEncryptionKey.import(stored, "base64")) as AESEncryptionKey;
    if (!create) throw new Error("The secure key for this Finora vault is missing. Do not erase app data; restore from an encrypted backup or contact support.");
    const key = (await AESEncryptionKey.generate(256)) as AESEncryptionKey;
    const encoded = await key.encoded("base64");
    await SecureStore.setItemAsync(DEVICE_KEY_ID, encoded, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    return key;
  })();
}

function utf8ToBase64(value: string): string {
  const encoded = encodeURIComponent(value);
  let binary = "";
  for (let i = 0; i < encoded.length; i += 1) {
    if (encoded[i] === "%") {
      binary += String.fromCharCode(parseInt(encoded.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      binary += encoded[i];
    }
  }
  return btoa(binary);
}

function base64ToUtf8(value: string): string {
  const binary = atob(value);
  let encoded = "";
  for (let i = 0; i < binary.length; i += 1) {
    encoded += `%${binary.charCodeAt(i).toString(16).padStart(2, "0")}`;
  }
  return decodeURIComponent(encoded);
}

export async function encryptVaultJson(json: string): Promise<string> {
  const key = await getDeviceKey(true);
  const sealed = await aesEncryptAsync(utf8ToBase64(json), key);
  const combined = await sealed.combined("base64");
  return combined as string;
}

export async function decryptVaultJson(payload: string): Promise<string> {
  const key = await getDeviceKey(false);
  const sealed = AESSealedData.fromCombined(payload);
  const plaintext = await aesDecryptAsync(sealed, key, { output: "base64" });
  if (typeof plaintext !== "string") throw new Error("The encrypted Finora data could not be decoded.");
  return base64ToUtf8(plaintext);
}

/** Migrates the old plaintext Finora/Spendy records only after a new encrypted copy is safely written. */
export async function migratePlaintextToEncryptedVault(json: string): Promise<void> {
  const encrypted = await encryptVaultJson(json);
  await AsyncStorage.setItem(ENCRYPTED_DATA_KEY, encrypted);
  await AsyncStorage.removeItem(LEGACY_FINORA_DATA_KEY);
}

/** Replaces a missing/corrupt device key only after a backup has been decrypted and the user confirms recovery. */
export async function resetDeviceVaultKeyForVerifiedRestore(): Promise<void> {
  await SecureStore.deleteItemAsync(DEVICE_KEY_ID);
  const key = (await AESEncryptionKey.generate(256)) as AESEncryptionKey;
  const encoded = await key.encoded("base64");
  await SecureStore.setItemAsync(DEVICE_KEY_ID, encoded, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function removeLegacySpendyKeys(): Promise<void> {
  await AsyncStorage.multiRemove(["@spendy_transactions", "@spendy_custom_categories"]);
}

export async function persistEncryptedVault(json: string): Promise<void> {
  const encrypted = await encryptVaultJson(json);
  await AsyncStorage.setItem(ENCRYPTED_DATA_KEY, encrypted);
}

export { utf8ToBase64, base64ToUtf8 };
