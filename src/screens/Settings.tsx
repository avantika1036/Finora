import React, { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import * as LocalAuthentication from "expo-local-authentication";
import * as Notifications from "expo-notifications";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Ionicons } from "@expo/vector-icons";
import { Button, Card, IconTile, Label, Screen } from "../components/ui";
import { removePin, setPin, verifyPin, PinLockedError } from "../lib/security";
import { useStore } from "../store";
import { dateKey } from "../lib/format";
import { createEncryptedBackup, restoreBackupReceipts, selectAndDecryptBackup } from "../lib/backup";
import { c } from "../theme";

const csvCell = (value: string | number) => {
  const raw = String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
};

export default function Settings() {
  const nav = useNavigation<any>();
  const { data, themeMode, setThemeMode, setUnlocked, pinEnabled, setPinEnabled, biometricEnabled, setBiometricEnabled, reset, replaceData, setDisplayName } = useStore();
  const [nameInput, setNameInput] = useState(data.displayName ?? "");
  const [securityAction, setSecurityAction] = useState<"none" | "enable" | "change" | "disable">("none");
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupRecoveryKey, setBackupRecoveryKey] = useState("");
  const [restoreKey, setRestoreKey] = useState("");

  useEffect(() => { setNameInput(data.displayName ?? ""); }, [data.displayName]);

  useEffect(() => {
    let active = true;
    (async () => {
      const [hardware, enrolled] = await Promise.all([
        LocalAuthentication.hasHardwareAsync().catch(() => false),
        LocalAuthentication.isEnrolledAsync().catch(() => false),
      ]);
      if (active) setBiometricAvailable(hardware && enrolled);
    })();
    return () => { active = false; };
  }, []);

  const exportCsv = async () => {
    const rows = data.txns.map((t) => {
      const category = data.categories.find((x) => x.id === t.categoryId)?.name ?? (t.kind === "transfer" ? "Transfer" : "");
      const from = data.accounts.find((a) => a.id === t.accountId)?.name ?? "";
      const to = data.accounts.find((a) => a.id === t.toAccountId)?.name ?? "";
      const fromAccount = data.accounts.find((a) => a.id === t.accountId);
      const toAccount = data.accounts.find((a) => a.id === t.toAccountId);
      return [dateKey(new Date(t.date)), t.kind, t.amount, fromAccount?.currency || data.currency, t.toAmount ?? "", toAccount?.currency || "", category, from, to, t.note, t.receipt?.name ?? ""].map(csvCell).join(",");
    });
    const contents = ["date,type,amount,currency,to_amount,to_currency,category,from_account,to_account,note,receipt_filename", ...rows].join("\n");
    const file = new File(Paths.cache, `finora-transactions-${dateKey(new Date())}.csv`);
    try {
      if (file.exists) file.delete();
      file.create();
      await file.write(contents);
      if (!(await Sharing.isAvailableAsync())) throw new Error("File sharing is not available on this device.");
      await Sharing.shareAsync(file.uri, { mimeType: "text/csv", dialogTitle: "Export Finora transactions" });
    } catch (error) {
      Alert.alert("Could not export CSV", error instanceof Error ? error.message : "Please try again.");
    }
  };

  const confirmCsvExport = () => Alert.alert(
    "Export a readable CSV?",
    "CSV files are not encrypted. Anyone who receives the file can read your transaction details. Continue only if you trust the destination.",
    [{ text: "Cancel", style: "cancel" }, { text: "Continue", onPress: () => { void exportCsv(); } }],
  );

  const createBackup = async () => {
    setBackupBusy(true);
    try {
      const recoveryKey = await createEncryptedBackup(data);
      setBackupRecoveryKey(recoveryKey);
    } catch (error) {
      Alert.alert("Backup could not be created", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setBackupBusy(false);
    }
  };

  const restoreBackup = async () => {
    if (!/^[0-9a-fA-F]{64}$/.test(restoreKey.trim())) {
      Alert.alert("Recovery key required", "Enter the 64-character recovery key that was created with this backup.");
      return;
    }
    setBackupBusy(true);
    try {
      const backup = await selectAndDecryptBackup(restoreKey);
      if (!backup) return;
      Alert.alert(
        "Replace current Finora data?",
        `The selected backup contains ${backup.data.txns.length} transactions and ${backup.data.accounts.length} accounts. Your current on-device data will be replaced.`,
        [
          { text: "Cancel", style: "cancel" },
          { text: "Restore backup", style: "destructive", onPress: () => {
            setBackupBusy(true);
            void (async () => {
              try {
                // Only materialise receipt files after the user confirms replacement.
                const restored = await restoreBackupReceipts(backup.data, backup.receipts);
                replaceData(restored);
                setRestoreKey("");
                Alert.alert("Backup restored", "Your encrypted backup has been restored to this device.");
              } catch (error) {
                Alert.alert("Could not restore backup", error instanceof Error ? error.message : "The backup attachments could not be restored.");
              } finally {
                setBackupBusy(false);
              }
            })();
          } },
        ],
      );
    } catch (error) {
      Alert.alert("Could not restore backup", error instanceof Error ? error.message : "The recovery key may be incorrect or the backup may be damaged.");
    } finally {
      setBackupBusy(false);
    }
  };

  const clearSecurityForm = () => {
    setSecurityAction("none");
    setCurrentPin("");
    setNewPin("");
    setConfirmPin("");
  };

  const saveSecurityAction = async () => {
    try {
      if ((securityAction === "change" || securityAction === "disable") && !(await verifyPin(currentPin))) {
        return Alert.alert("Incorrect current PIN", "Enter your existing PIN to continue.");
      }
      if (securityAction === "disable") {
        await removePin();
        await setBiometricEnabled(false);
        setPinEnabled(false);
        setUnlocked(true);
        clearSecurityForm();
        return Alert.alert("App lock turned off", "Finora will open without asking for a PIN.");
      }
      if (!/^\d{6}$/.test(newPin)) return Alert.alert("Invalid PIN", "Choose a six-digit PIN.");
      if (/^(\d)\1{5}$/.test(newPin) || newPin === "123456" || newPin === "654321") {
        return Alert.alert("Choose a stronger PIN", "Avoid repeated digits and obvious sequences.");
      }
      if (newPin !== confirmPin) return Alert.alert("PINs do not match", "Enter the same six digits in both fields.");
      await setPin(newPin);
      setPinEnabled(true);
      setUnlocked(true);
      clearSecurityForm();
      Alert.alert(securityAction === "change" ? "PIN updated" : "App lock enabled", "Finora locks after 30 seconds in the background.");
    } catch (error) {
      const message = error instanceof PinLockedError ? error.message : "Please try again. Your existing security setting has not been intentionally changed.";
      Alert.alert("Could not update app lock", message);
    }
  };

  const toggleBiometrics = async (enabled: boolean) => {
    if (!enabled) {
      await setBiometricEnabled(false);
      return;
    }
    if (!pinEnabled) {
      Alert.alert("Enable app lock first", "Set a Finora PIN before enabling fingerprint or face unlock.");
      return;
    }
    if (!biometricAvailable) {
      Alert.alert("Biometrics unavailable", "Set up a fingerprint or face unlock in your device settings first.");
      return;
    }
    try {
      const auth = await LocalAuthentication.authenticateAsync({ promptMessage: "Enable biometric unlock for Finora", disableDeviceFallback: true, biometricsSecurityLevel: "strong" });
      if (auth.success) await setBiometricEnabled(true);
    } catch {
      Alert.alert("Could not enable biometrics", "Use your PIN to unlock Finora.");
    }
  };

  return <Screen><SafeAreaView style={{ flex: 1 }} edges={["top"]}>
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120, gap: 14 }} keyboardShouldPersistTaps="handled">
      <View style={{ marginBottom: 2 }}>
        <Text style={{ color: c.text, fontSize: 28, fontWeight: "700" }}>Settings</Text>
        <Text style={{ color: c.muted, fontSize: 13, marginTop: 4 }}>Make Finora work the way you prefer.</Text>
      </View>

      <Card style={{ gap: 14, padding: 18 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <IconTile name="person-outline" color="#8B7CFA" size={44}/>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: c.text, fontSize: 16, fontWeight: "700" }}>Profile</Text>
            <Text style={{ color: c.muted, fontSize: 12 }}>Used for your greeting on Home.</Text>
          </View>
        </View>
        <TextInput
          value={nameInput}
          onChangeText={setNameInput}
          onEndEditing={() => setDisplayName(nameInput)}
          onSubmitEditing={() => setDisplayName(nameInput)}
          placeholder="Your name (optional)"
          placeholderTextColor={c.faint}
          autoCapitalize="words"
          autoCorrect={false}
          maxLength={40}
          returnKeyType="done"
          style={{ height: 50, borderRadius: 14, backgroundColor: c.cardAlt, borderWidth: 1, borderColor: c.border, color: c.text, paddingHorizontal: 14, fontSize: 15 }}
        />
      </Card>

      <Card style={{ gap: 14, padding: 18 }}>
        <Pressable onPress={() => nav.navigate("Currencies")} accessibilityRole="button" style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <IconTile name="cash-outline" color="#38BDF8" size={48}/>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ color: c.text, fontSize: 16, fontWeight: "700" }}>Currency & exchange rates</Text>
              <Text style={{ color: c.muted, fontSize: 12 }}>Reporting currency: <Text style={{ color: c.text, fontWeight: "700" }}>{data.currency}</Text></Text>
            </View>
          </View>
          <Text style={{ color: c.muted, fontSize: 12, lineHeight: 18 }}>Manage the currency used for your totals and conversion rates for other accounts.</Text>
          <View style={{ minHeight: 54, paddingHorizontal: 16, borderRadius: 16, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: c.cardAlt, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <Text style={{ color: c.text, fontSize: 14, fontWeight: "700", flex: 1 }}>Open currency settings</Text>
            <Ionicons name="chevron-forward" size={19} color={c.accent}/>
          </View>
        </Pressable>
      </Card>

      <Card style={{ gap: 14, padding: 18 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <IconTile name="color-palette-outline" color="#A78BFA" size={44}/>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: c.text, fontSize: 16, fontWeight: "700" }}>Appearance</Text>
            <Text style={{ color: c.muted, fontSize: 12 }}>Choose how Finora looks on this device.</Text>
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 10 }}>
          {([{ mode: "dark" as const, title: "Dark", icon: "moon" as const, description: "Midnight navy" }, { mode: "light" as const, title: "Light", icon: "sunny" as const, description: "Soft and bright" }]).map((option) => {
            const active = themeMode === option.mode;
            return <Pressable key={option.mode} onPress={() => setThemeMode(option.mode)} accessibilityRole="button" accessibilityState={{ selected: active }} style={{ flex: 1, minHeight: 76, borderRadius: 16, padding: 12, gap: 6, backgroundColor: active ? c.accentSoft : c.cardAlt, borderWidth: 1.5, borderColor: active ? c.accent : c.border, justifyContent: "center" }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Ionicons name={option.icon} size={18} color={active ? c.accent : c.muted}/>
                <Text style={{ color: c.text, fontSize: 14, fontWeight: "700" }}>{option.title}</Text>
                {active ? <Ionicons name="checkmark-circle" size={16} color={c.accent} style={{ marginLeft: "auto" }}/> : null}
              </View>
              <Text style={{ color: c.muted, fontSize: 11 }}>{option.description}</Text>
            </Pressable>;
          })}
        </View>
        <Text style={{ color: c.faint, fontSize: 11, lineHeight: 16 }}>Your choice is saved on this device and applied throughout Finora.</Text>
      </Card>

      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <IconTile name="lock-closed-outline" color={c.teal}/>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text, fontSize: 16, fontWeight: "700" }}>App security</Text>
            <Text style={{ color: c.faint, fontSize: 12, marginTop: 2 }}>{pinEnabled ? "Protected with a local PIN" : "Optional device lock"}</Text>
          </View>
        </View>
        <Text style={{ color: c.muted, fontSize: 13, lineHeight: 19 }}>
          {pinEnabled ? "Finora asks for your PIN when you return after being away for more than 30 seconds. Repeated incorrect attempts trigger a timed lockout." : "Finora opens directly. Add a six-digit PIN if you want to lock the app when you leave it."}
        </Text>
        {securityAction === "none" ? <>
          <Button title={pinEnabled ? "Change PIN" : "Set up a PIN"} tone="ghost" onPress={() => setSecurityAction(pinEnabled ? "change" : "enable")}/>
          {pinEnabled ? <Button title="Turn off app lock" tone="ghost" onPress={() => setSecurityAction("disable")}/> : null}
          {pinEnabled ? <Button title="Lock Finora now" tone="ghost" onPress={() => setUnlocked(false)}/> : null}
        </> : <>
          {(securityAction === "change" || securityAction === "disable") ? <PinInput value={currentPin} onChange={setCurrentPin} placeholder="Current PIN"/> : null}
          {securityAction !== "disable" ? <>
            <PinInput value={newPin} onChange={setNewPin} placeholder="New six-digit PIN"/>
            <PinInput value={confirmPin} onChange={setConfirmPin} placeholder="Confirm new PIN"/>
          </> : null}
          <Button title={securityAction === "disable" ? "Turn off app lock" : securityAction === "change" ? "Save new PIN" : "Enable app lock"} onPress={saveSecurityAction}/>
          <Button title="Cancel" tone="ghost" onPress={clearSecurityForm}/>
        </>}
        {pinEnabled ? <View style={{ borderTopWidth: 1, borderTopColor: c.border, paddingTop: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text, fontWeight: "600", fontSize: 13 }}>Use device biometrics</Text>
            <Text style={{ color: c.faint, fontSize: 11, marginTop: 2 }}>{biometricAvailable ? "Fingerprint or face unlock" : "Set up biometrics on your device first"}</Text>
          </View>
          <Switch value={biometricEnabled} onValueChange={(value) => { void toggleBiometrics(value); }} disabled={!biometricAvailable} trackColor={{ false: c.cardSoft, true: c.accentDeep }} thumbColor={biometricEnabled ? c.accent : c.muted}/>
        </View> : null}
      </Card>

      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <IconTile name="shield-checkmark-outline" color={c.pos}/>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text, fontSize: 16, fontWeight: "700" }}>Encrypted on this device</Text>
            <Text style={{ color: c.faint, fontSize: 12, marginTop: 2 }}>AES-256-GCM · device-protected key</Text>
          </View>
        </View>
        <Text style={{ color: c.muted, fontSize: 13, lineHeight: 19 }}>Your finance records are encrypted before being saved. The encryption key is held in the phone's secure storage. Finora does not connect to your bank or upload your records.</Text>
      </Card>

      <Card style={{ gap: 10 }}>
        <Label>Back up and restore</Label>
        <Text style={{ color: c.muted, fontSize: 13, lineHeight: 19 }}>Create an encrypted backup that can be restored on another device. You can save the file to Google Drive, OneDrive or another cloud folder using your phone's share sheet. Finora does not automatically synchronise devices; the recovery key is separate from the file.</Text>
        <Button title={backupBusy ? "Working…" : "Create encrypted backup"} onPress={() => { void createBackup(); }} disabled={backupBusy}/>
        {backupRecoveryKey ? <View style={{ backgroundColor: c.cardAlt, padding: 12, borderRadius: 14, gap: 8 }}>
          <Text style={{ color: c.pos, fontWeight: "700", fontSize: 13 }}>Backup created. Save this recovery key.</Text>
          <Text selectable style={{ color: c.text, fontSize: 13, lineHeight: 20, letterSpacing: 0.4 }}>{backupRecoveryKey}</Text>
          <Text style={{ color: c.faint, fontSize: 11 }}>This key is shown only now. Anyone with both the backup file and this key can read the backup. Do not send them together to an untrusted destination.</Text>
          <Button title="I've saved the recovery key" tone="ghost" onPress={() => setBackupRecoveryKey("")}/>
        </View> : null}
        <View style={{ borderTopWidth: 1, borderTopColor: c.border, paddingTop: 12, gap: 8 }}>
          <Text style={{ color: c.text, fontWeight: "600", fontSize: 13 }}>Restore an encrypted backup</Text>
          <TextInput value={restoreKey} onChangeText={setRestoreKey} placeholder="64-character recovery key" placeholderTextColor={c.faint} autoCapitalize="none" autoCorrect={false} secureTextEntry style={{ minHeight: 48, borderRadius: 14, backgroundColor: c.cardAlt, borderWidth: 1, borderColor: c.border, color: c.text, paddingHorizontal: 13, fontSize: 12 }}/>
          <Button title={backupBusy ? "Working…" : "Choose backup file and restore"} tone="ghost" onPress={() => { void restoreBackup(); }} disabled={backupBusy}/>
        </View>
      </Card>

      <Card style={{ gap: 10 }}>
        <Label>Import a bank statement</Label>
        <Text style={{ color: c.muted, fontSize: 13, lineHeight: 19 }}>Import a CSV statement from your bank. Choose the account and review the transactions before they are added.</Text>
        <Button title="Import transactions from CSV" tone="ghost" onPress={() => nav.navigate("ImportCsv")}/>
      </Card>

      <Card style={{ gap: 10 }}>
        <Label>Export</Label>
        <Text style={{ color: c.muted, fontSize: 13, lineHeight: 19 }}>CSV is useful for spreadsheets, but it is not encrypted. Finora asks before sharing it.</Text>
        <Button title="Export transactions as CSV" tone="ghost" onPress={confirmCsvExport}/>
      </Card>

      <Card style={{ gap: 10 }}>
        <Label>Manage your data</Label>
        <Text style={{ color: c.muted, fontSize: 13, lineHeight: 19 }}>Accounts, categories, budgets, goals and recurring payments live together under Plan. Settings is reserved for app preferences and data protection.</Text>
        <Button title="Open planning tools" tone="ghost" onPress={() => nav.navigate("Plan")}/>
        <Button title="Erase all data" tone="danger" onPress={() => Alert.alert("Erase all Finora data?", "This removes the encrypted ledger, accounts, transactions, budgets, goals, categories and recurring schedules from this device. This cannot be undone without a backup.", [{ text: "Cancel", style: "cancel" }, { text: "Erase all data", style: "destructive", onPress: () => { void Notifications.cancelAllScheduledNotificationsAsync().finally(reset); } }])}/>
      </Card>
      <Text style={{ color: c.faint, fontSize: 11, textAlign: "center", marginTop: 5 }}>Finora 1.8.0 · Your money, organised.</Text>
    </ScrollView>
  </SafeAreaView></Screen>;
}

const PinInput = ({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) => (
  <TextInput value={value} onChangeText={(v) => onChange(v.replace(/\D/g, "").slice(0, 6))} placeholder={placeholder} placeholderTextColor={c.faint} keyboardType="number-pad" secureTextEntry style={{ height: 50, borderRadius: 16, backgroundColor: c.cardAlt, borderWidth: 1, borderColor: c.border, color: c.text, paddingHorizontal: 14, fontSize: 15 }}/>
);
