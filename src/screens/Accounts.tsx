import React from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { Button, Card, Empty, IconTile, Screen } from "../components/ui";
import { useStore } from "../store";
import { money } from "../lib/format";
import { cancelRecurringReminder } from "../lib/reminders";
import { AccountType } from "../types";
import { c, num } from "../theme";

export const typeMeta: Record<AccountType, { label: string; icon: string; color: string }> = {
  bank: { label: "Bank accounts", icon: "business-outline", color: c.accent },
  cash: { label: "Cash", icon: "cash-outline", color: c.pos },
  savings: { label: "Savings", icon: "shield-checkmark-outline", color: "#3FA7D6" },
  debt: { label: "Debts", icon: "card-outline", color: c.neg },
};

export default function Accounts() {
  const nav = useNavigation<any>();
  const { data, balanceOf, removeAccount } = useStore();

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
          {data.accounts.length > 0 && <Text style={{ color: c.faint, fontSize: 12, textAlign: "center" }}>Press and hold an account to delete it</Text>}
          <Button title="Add account" tone={data.accounts.length ? "ghost" : "primary"} onPress={() => nav.navigate("AddAccount")} />
        </ScrollView>
      </SafeAreaView>
    </Screen>
  );
}
