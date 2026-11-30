import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";

const PIN_KEY = "finora.pin"; // Retained so existing Phase 1 PINs remain valid.
const ATTEMPT_KEY = "finora.pin.attempts.v1";
const BIOMETRIC_KEY = "finora.biometric.enabled.v1";
const MAX_ATTEMPTS = 5;
const BASE_LOCK_MS = 30_000;
const MAX_LOCK_MS = 15 * 60_000;

type AttemptState = { failures: number; lockouts: number; blockedUntil: number };
const emptyAttempts: AttemptState = { failures: 0, lockouts: 0, blockedUntil: 0 };

export class PinLockedError extends Error {
  remainingSeconds: number;
  constructor(remainingSeconds: number) {
    super(`Too many incorrect attempts. Try again in ${remainingSeconds} seconds.`);
    this.name = "PinLockedError";
    this.remainingSeconds = remainingSeconds;
  }
}

const hash = (pin: string, salt: string) =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);

async function readAttempts(): Promise<AttemptState> {
  // Do not fail open if SecureStore cannot be read: the retry state is part of
  // the PIN gate and must remain persistent across app restarts.
  const raw = await SecureStore.getItemAsync(ATTEMPT_KEY);
  if (!raw) return { ...emptyAttempts };
  let value: any;
  try { value = JSON.parse(raw); }
  catch { throw new Error("Finora's security state could not be read. Do not clear app data; restore from a backup or contact support."); }
  if (!value || !Number.isFinite(Number(value.failures)) || !Number.isFinite(Number(value.lockouts)) || !Number.isFinite(Number(value.blockedUntil))) {
    throw new Error("Finora's security state is invalid. Do not clear app data; restore from a backup or contact support.");
  }
  return {
    failures: Math.max(0, Number(value.failures)),
    lockouts: Math.max(0, Number(value.lockouts)),
    blockedUntil: Math.max(0, Number(value.blockedUntil)),
  };
}

async function writeAttempts(value: AttemptState) {
  await SecureStore.setItemAsync(ATTEMPT_KEY, JSON.stringify(value));
}

export const hasPin = async () => !!(await SecureStore.getItemAsync(PIN_KEY));
export const hasBiometricPreference = async () => (await SecureStore.getItemAsync(BIOMETRIC_KEY)) === "true";
export const setBiometricPreference = (enabled: boolean) => SecureStore.setItemAsync(BIOMETRIC_KEY, enabled ? "true" : "false");

export async function setPin(pin: string) {
  if (!/^\d{6}$/.test(pin)) throw new Error("PIN must contain exactly six digits.");
  if (/^(\d)\1{5}$/.test(pin) || pin === "123456" || pin === "654321") throw new Error("Choose a less predictable six-digit PIN.");
  const salt = Crypto.randomUUID();
  await SecureStore.setItemAsync(PIN_KEY, JSON.stringify({ salt, h: await hash(pin, salt) }));
  await writeAttempts({ ...emptyAttempts });
}

export async function verifyPin(pin: string): Promise<boolean> {
  const attempts = await readAttempts();
  const now = Date.now();
  if (attempts.blockedUntil > now) {
    throw new PinLockedError(Math.ceil((attempts.blockedUntil - now) / 1000));
  }

  const raw = await SecureStore.getItemAsync(PIN_KEY);
  if (!raw) return false;
  const { salt, h } = JSON.parse(raw) as { salt: string; h: string };
  const valid = (await hash(pin, salt)) === h;
  if (valid) {
    await writeAttempts({ ...emptyAttempts });
    return true;
  }

  const failures = attempts.failures + 1;
  if (failures >= MAX_ATTEMPTS) {
    const lockouts = attempts.lockouts + 1;
    const delay = Math.min(MAX_LOCK_MS, BASE_LOCK_MS * (2 ** Math.min(lockouts - 1, 5)));
    await writeAttempts({ failures: 0, lockouts, blockedUntil: now + delay });
  } else {
    await writeAttempts({ ...attempts, failures, blockedUntil: 0 });
  }
  return false;
}

export async function getPinLockoutSeconds(): Promise<number> {
  const attempts = await readAttempts();
  return Math.max(0, Math.ceil((attempts.blockedUntil - Date.now()) / 1000));
}

export async function removePin() {
  await SecureStore.deleteItemAsync(PIN_KEY);
  await SecureStore.deleteItemAsync(ATTEMPT_KEY);
  await SecureStore.deleteItemAsync(BIOMETRIC_KEY);
}
