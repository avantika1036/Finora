import React from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { Button, Card, Empty, IconTile, Screen } from "../components/ui";
import { useStore } from "../store";
import { advanceDate, dateKey, money } from "../lib/format";
import { cancelRecurringReminder, scheduleRecurringReminder } from "../lib/reminders";
import { c, num } from "../theme";

export default function Recurring() {
  const nav = useNavigation<any>();
  const { data, toggleRecurring, removeRecurring, recordRecurring } = useStore();
  const today = dateKey(new Date());
  return <Screen><SafeAreaView style={{ flex: 1 }} edges={["top"]}>
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120, gap: 14 }}>
      <Text style={{ color: c.text, fontSize: 28, fontWeight: "700" }}>Recurring payments</Text>
      <Text style={{ color: c.muted, fontSize: 13, lineHeight: 19, marginTop: -8 }}>Keep regular bills and income in one place. Nothing is posted automatically.</Text>
      {data.recurring.length === 0 ? <Card><Empty icon="calendar-outline" title="Nothing scheduled yet" body="Add regular bills, subscriptions or income. When a payment is due, you can record it with one tap."/></Card> : data.recurring.map((item) => {
        const category = data.categories.find((cat) => cat.id === item.categoryId);
        const account = data.accounts.find((a) => a.id === item.accountId);
        const due = item.nextDate <= today;
        return <Pressable key={item.id} onPress={() => nav.navigate("AddRecurring", { recurringId: item.id })}>
          <Card style={{ gap: 11, opacity: item.active ? 1 : 0.62 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <IconTile name={category?.icon ?? "repeat-outline"} color={category?.color ?? c.accent}/>
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.text, fontSize: 15, fontWeight: "700" }}>{item.title}</Text>
                <Text style={{ color: c.faint, fontSize: 11, marginTop: 3 }}>{item.frequency[0].toUpperCase() + item.frequency.slice(1)} · {account?.name ?? "Account"} · {item.kind === "expense" ? "Paid from" : "Deposited to"}</Text>
              </View>
              <Text style={[{ color: item.kind === "income" ? c.pos : c.text, fontWeight: "700" }, num]}>{money(item.amount, account?.currency || data.currency)}</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={{ color: due ? (item.active ? c.pos : c.faint) : c.muted, fontSize: 12, fontWeight: "600" }}>{item.active ? (due ? `Due · ${item.nextDate}` : `Next · ${item.nextDate}`) : "Paused"}</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Pressable onPress={(e: any) => { e.stopPropagation?.(); toggleRecurring(item.id); if (item.active) void cancelRecurringReminder(item.id); else if (item.reminderEnabled) void scheduleRecurringReminder({ ...item, active: true }); }} style={{ paddingHorizontal: 11, paddingVertical: 7, borderRadius: 10, backgroundColor: c.cardAlt }}><Text style={{ color: c.muted, fontSize: 11, fontWeight: "700" }}>{item.active ? "Pause" : "Resume"}</Text></Pressable>
                {item.active && due ? <Pressable onPress={(e: any) => { e.stopPropagation?.(); recordRecurring(item.id); const nextDate = advanceDate(item.nextDate, item.frequency, item.anchorDay); if (item.reminderEnabled) void scheduleRecurringReminder({ ...item, nextDate }); Alert.alert("Payment recorded", "A transaction has been added and the next due date has been updated."); }} style={{ paddingHorizontal: 11, paddingVertical: 7, borderRadius: 10, backgroundColor: c.accentSoft }}><Text style={{ color: c.accent, fontSize: 11, fontWeight: "700" }}>Record</Text></Pressable> : null}
                <Pressable onPress={(e: any) => { e.stopPropagation?.(); Alert.alert("Remove schedule?", "Recorded transactions will remain in your history.", [{ text: "Cancel", style: "cancel" }, { text: "Remove", style: "destructive", onPress: () => { void cancelRecurringReminder(item.id); removeRecurring(item.id); } }]); }} style={{ paddingHorizontal: 11, paddingVertical: 7, borderRadius: 10, backgroundColor: c.negSoft }}><Text style={{ color: c.neg, fontSize: 11, fontWeight: "700" }}>Remove</Text></Pressable>
              </View>
            </View>
            {item.reminderEnabled ? <Text style={{ color: c.teal, fontSize: 10 }}>Due-date reminder enabled</Text> : null}
            <Text style={{ color: c.faint, fontSize: 10 }}>Tap the card to edit this schedule.</Text>
          </Card>
        </Pressable>;
      })}
      <Button title="Add recurring item" onPress={() => nav.navigate("AddRecurring")}/>
    </ScrollView>
  </SafeAreaView></Screen>;
}
