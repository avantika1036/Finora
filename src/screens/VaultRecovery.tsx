import React, { useState } from "react";
import { Alert, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Card, Label, Screen } from "../components/ui";
import { DecryptedBackup, restoreBackupReceipts, selectAndDecryptBackup } from "../lib/backup";
import { persistEncryptedVault, resetDeviceVaultKeyForVerifiedRestore } from "../lib/secureData";
import { useStore } from "../store";
import { c } from "../theme";

export default function VaultRecovery() {
  const { storageError, replaceData } = useStore();
  const [recoveryKey, setRecoveryKey] = useState("");
  const [busy, setBusy] = useState(false);

  const commitRestore = async (backup: DecryptedBackup | null) => {
    if (!backup) return;
    setBusy(true);
    try {
      // The current vault is already unreadable. Rotate the device key only
      // after a valid backup has been decrypted and the user confirms restore.
      await resetDeviceVaultKeyForVerifiedRestore();
      // Re-encrypt embedded receipt files only after the new device key exists.
      const recovered = await restoreBackupReceipts(backup.data, backup.receipts);
      await persistEncryptedVault(JSON.stringify(recovered));
      replaceData(recovered);
      setRecoveryKey("");
      Alert.alert("Backup restored", "Finora has restored the backup. Keep a copy of the recovery key in a separate safe place.");
    } catch (error) {
      Alert.alert("Restore failed", error instanceof Error ? error.message : "Finora could not prepare this device for recovery.");
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    if (!/^[0-9a-fA-F]{64}$/.test(recoveryKey.trim())) {
      Alert.alert("Recovery key required", "Enter the 64-character recovery key that was created with your Finora backup.");
      return;
    }
    setBusy(true);
    try {
      const recovered = await selectAndDecryptBackup(recoveryKey);
      if (!recovered) return;
      Alert.alert(
        "Restore this backup?",
        `This backup contains ${recovered.data.txns.length} transactions and ${recovered.data.accounts.length} accounts. It will replace the unreadable local vault on this device.`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Restore backup",
            style: "destructive",
            onPress: () => { void commitRestore(recovered); },
          },
        ],
      );
    } catch (error) {
      Alert.alert("Restore failed", error instanceof Error ? error.message : "The recovery key may be incorrect or the backup may be damaged.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 22, justifyContent: "center", gap: 16 }} keyboardShouldPersistTaps="handled">
          <View style={{ alignItems: "center", gap: 10, marginBottom: 8 }}>
            <View style={{ width: 58, height: 58, borderRadius: 20, backgroundColor: c.negSoft, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ color: c.neg, fontSize: 25, fontWeight: "700" }}>!</Text>
            </View>
            <Text style={{ color: c.text, fontSize: 24, fontWeight: "800", textAlign: "center" }}>Your vault needs recovery</Text>
            <Text style={{ color: c.muted, fontSize: 14, lineHeight: 21, textAlign: "center" }}>{storageError ?? "Finora could not open the encrypted data on this device."}</Text>
          </View>
          <Card style={{ gap: 12 }}>
            <Text style={{ color: c.text, fontSize: 16, fontWeight: "700" }}>Restore an encrypted backup</Text>
            <Text style={{ color: c.muted, fontSize: 13, lineHeight: 19 }}>Choose the Finora backup file and enter the separate 64-character recovery key that was shown when you created it. Finora will verify the backup before replacing anything.</Text>
            <Label>Backup recovery key</Label>
            <TextInput
              value={recoveryKey}
              onChangeText={setRecoveryKey}
              placeholder="64-character recovery key"
              placeholderTextColor={c.faint}
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              style={{ minHeight: 52, borderRadius: 14, backgroundColor: c.cardAlt, borderWidth: 1, borderColor: c.border, color: c.text, paddingHorizontal: 13, fontSize: 12 }}
            />
            <Button title={busy ? "Checking backup…" : "Choose backup file"} onPress={() => { void restore(); }} disabled={busy} />
          </Card>
          <Text style={{ color: c.faint, fontSize: 12, textAlign: "center", lineHeight: 18 }}>Do not uninstall Finora or clear its app storage. If you don't have an encrypted backup, preserve this installation and contact the project support team before taking further action.</Text>
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}
