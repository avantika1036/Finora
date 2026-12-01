import React, { useState } from "react";
import { Alert, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { Button, Card, Empty, IconTile, Screen } from "../components/ui";
import { useStore } from "../store";
import { money } from "../lib/format";
import { cancelRecurringReminder } from "../lib/reminders";
import { Account, AccountType } from "../types";
import { c, num } from "../theme";

export const typeMeta: Record<AccountType, { label: string; icon: string; color: string }> = {
  bank: { label: "Bank accounts", icon: "business-outline", color: c.accent },
  cash: { label: "Cash", icon: "cash-outline", color: c.pos },
  savings: { label: "Savings", icon: "shield-checkmark-outline", color: "#3FA7D6" },
  debt: { label: "Debts", icon: "card-outline", color: c.neg },
};

export default function Accounts() {
  const nav = useNavigation<any>();
  const { data, balanceOf, removeAccount, updateAccount } = useStore();
  const [editing, setEditing] = useState<Account | null>(null);
  const [thresholdInput, setThresholdInput] = useState("");

  const openEditor = (account: Account) => {
    setEditing(account);
    setThresholdInput(account.lowBalanceThreshold ? String(account.lowBalanceThreshold) : "");
  };

  const saveThreshold = () => {
    if (!editing) return;
    const parsed = thresholdInput.trim() ? Number(thresholdInput.replace(",", ".")) : undefined;
    if (parsed !== undefined && (!Number.isFinite(parsed) || parsed <= 0)) {
      Alert.alert("Invalid amount", "Enter a positive number, or clear the field to disable the alert.");
      return;
    }
    updateAccount(editing.id, { lowBalanceThreshold: parsed });
    setEditing(null);
  };

  const confirmDelete = (id: string, name: string) =>
    Alert.alert(`Delete ${name}?`, "Transactions, linked transfers and recurring schedules using this account will also be removed.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => { data.recurring.filter((item) => item.accountId === id).forEach((item) => { void cancelRecurringReminder(item.id); }); removeAccount(id); } },
    ]);

  return (
    <Screen>
      <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120, gap: 14 }}>
          <Text style={{ color: c.text, fontSize: 28, fontWeight: "700", marginBottom: 6 }}>Accounts</Text>
          {data.accounts.length === 0 && (
            <Card><Empty icon="business-outline" title="No accounts yet" body="Add a bank account, cash or savings pot to start tracking your net worth." /></Card>
          )}
          {(Object.keys(typeMeta) as AccountType[]).map((type) => {
            const list = data.accounts.filter((a) => a.type === type);
            if (!list.length) return null;
            const meta = typeMeta[type];
            return (
              <View key={type}>
                <Text style={{ color: c.muted, fontSize: 12, fontWeight: "700", letterSpacing: 0.8, textTransform: "uppercase", marginBottom: 8 }}>{meta.label}</Text>
                <Card style={{ paddingVertical: 6 }}>
                  {list.map((a, i) => (
                    <Pressable
                      key={a.id}
                      onPress={() => openEditor(a)}
                      onLongPress={() => confirmDelete(a.id, a.name)}
                      style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}
                    >
                      <IconTile name={meta.icon} color={meta.color} />
                      <Text style={{ flex: 1, color: c.text, fontSize: 15, fontWeight: "600" }}>{a.name}</Text>
                      <View style={{ alignItems: "flex-end", gap: 2 }}><Text style={[{ color: type === "debt" ? c.neg : c.text, fontSize: 15, fontWeight: "700" }, num]}>{money(balanceOf(a), a.currency || data.currency)}</Text><Text style={{ color: c.faint, fontSize: 10 }}>{a.currency || data.currency}</Text></View>
                    </Pressable>
                  ))}
                </Card>
              </View>
            );
          })}
          {data.accounts.length > 0 && null}
          <Button title="Add account" tone={data.accounts.length ? "ghost" : "primary"} onPress={() => nav.navigate("AddAccount")} />
          <Text style={{ color: c.faint, fontSize: 11, textAlign: "center" }}>Tap an account to set a low-balance alert · Press and hold to delete</Text>
        </ScrollView>
      </SafeAreaView>
      <Modal visible={!!editing} transparent animationType="slide" onRequestClose={() => setEditing(null)}>
        <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(2,10,18,0.64)" }}>
          <Pressable onPress={() => setEditing(null)} style={{ flex: 1 }}/>
          <View style={{ backgroundColor: c.bgTop, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20, borderWidth: 1, borderColor: c.border, gap: 14 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={{ color: c.text, fontSize: 18, fontWeight: "800" }}>{editing?.name}</Text>
              <Pressable onPress={() => setEditing(null)}><Text style={{ color: c.muted, fontSize: 24 }}>×</Text></Pressable>
            </View>
            <Text style={{ color: c.muted, fontSize: 12 }}>Get a notification (once a day) when this account's balance drops below the amount below. Leave empty to disable.</Text>
            <TextInput
              value={thresholdInput}
              onChangeText={setThresholdInput}
              placeholder={`Amount in ${editing?.currency || data.currency}`}
              placeholderTextColor={c.faint}
              keyboardType="decimal-pad"
              style={{ height: 50, borderRadius: 14, backgroundColor: c.cardAlt, borderWidth: 1, borderColor: c.border, color: c.text, paddingHorizontal: 14, fontSize: 15 }}
            />
            <View style={{ flexDirection: "row", gap: 10 }}>
              {editing?.lowBalanceThreshold ? <Button title="Clear alert" tone="danger" onPress={() => { updateAccount(editing.id, { lowBalanceThreshold: undefined }); setEditing(null); }}/> : null}
              <Button title="Save" onPress={saveThreshold} />
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}
