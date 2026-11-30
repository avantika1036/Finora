import React, { useMemo, useState } from "react";
import { Alert, ScrollView, Switch, Text, View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { Button, Chip, Field, Label, Screen } from "../components/ui";
import { useStore } from "../store";
import { dateKey, isDateKey } from "../lib/format";
import { RecurringFrequency } from "../types";
import { c } from "../theme";
import { cancelRecurringReminder, scheduleRecurringReminder } from "../lib/reminders";

export default function AddRecurring() {
  const nav = useNavigation<any>();
  const route = useRoute<any>();
  const { data, saveRecurring } = useStore();
  const id = route.params?.recurringId as string | undefined;
  const existing = id ? data.recurring.find((r) => r.id === id) : undefined;
  const [title, setTitle] = useState(existing?.title ?? "");
  const [kind, setKind] = useState<"expense" | "income">(existing?.kind ?? "expense");
  const [amount, setAmount] = useState(existing ? String(existing.amount) : "");
  const [accountId, setAccountId] = useState(existing?.accountId ?? data.accounts.find((a) => a.type !== "debt")?.id ?? data.accounts[0]?.id ?? "");
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? data.categories.find((cat) => cat.kind === "expense")?.id ?? "");
  const [frequency, setFrequency] = useState<RecurringFrequency>(existing?.frequency ?? "monthly");
  const [nextDate, setNextDate] = useState(existing?.nextDate ?? dateKey(new Date()));
  const [reminderEnabled, setReminderEnabled] = useState(existing?.reminderEnabled ?? false);
  const cats = useMemo(() => data.categories.filter((cat) => cat.kind === kind), [data.categories, kind]);
  const valid = !!title.trim() && Number(amount) > 0 && Number.isFinite(Number(amount)) && !!accountId && !!categoryId && isDateKey(nextDate);
  const save = async () => {
    if (!valid) return;
    const payload = { title: title.trim(), kind, amount: Number(amount), accountId, categoryId, frequency, nextDate, active: existing?.active ?? true, reminderEnabled, anchorDay: existing && nextDate === existing.nextDate ? existing.anchorDay : Number(nextDate.slice(8, 10)) };
    const savedId = saveRecurring(payload, id);
    try {
      const result = reminderEnabled ? await scheduleRecurringReminder({ ...payload, id: savedId }) : (await cancelRecurringReminder(savedId), { scheduled: false, reason: "disabled" as const });
      if (reminderEnabled && result.reason === "permission") {
        saveRecurring({ ...payload, reminderEnabled: false }, savedId);
        Alert.alert("Reminders not enabled", "Finora saved the schedule, but notification permission was not granted. You can enable notifications in your phone settings, then edit this schedule to turn reminders on.");
      }
      if (reminderEnabled && result.reason === "past") {
        saveRecurring({ ...payload, reminderEnabled: false }, savedId);
        Alert.alert("Schedule saved", "This due date has already passed, so no notification was scheduled. Update the next due date to receive a reminder.");
      }
    } catch {
      saveRecurring({ ...payload, reminderEnabled: false }, savedId);
      Alert.alert("Schedule saved", "The recurring item was saved, but its notification could not be scheduled. The reminder was turned off; check notification permissions and try again.");
    }
    nav.goBack();
  };

  if (data.accounts.length === 0) return <Screen><View style={{ flex: 1, justifyContent: "center", padding: 24 }}><Text style={{ color: c.text, fontSize: 18, fontWeight: "700", textAlign: "center" }}>Create an account first</Text><Text style={{ color: c.muted, textAlign: "center", marginVertical: 12 }}>Recurring items need an account for when you record them.</Text><Button title="Go back" onPress={() => nav.goBack()}/></View></Screen>;

  return <Screen><ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
    <Text style={{ color: c.muted, fontSize: 13, lineHeight: 19, marginBottom: 18 }}>View upcoming due dates here. Finora will not create transactions until you choose Record.</Text>
    <Field label="Name" value={title} onChangeText={setTitle} placeholder="e.g. Internet subscription" autoFocus={!existing}/>
    <Label>Type</Label><View style={{ flexDirection: "row", marginBottom: 16 }}><Chip label="Expense" active={kind === "expense"} onPress={() => { setKind("expense"); setCategoryId(data.categories.find((x) => x.kind === "expense")?.id ?? ""); }}/><Chip label="Income" active={kind === "income"} onPress={() => { setKind("income"); setCategoryId(data.categories.find((x) => x.kind === "income")?.id ?? ""); }}/></View>
    <Field label={`Amount (${data.accounts.find((a) => a.id === accountId)?.currency || data.currency})`} value={amount} onChangeText={setAmount} placeholder="0.00" keyboardType="decimal-pad"/>
    <Label>Account</Label><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>{data.accounts.map((a) => <Chip key={a.id} label={a.name} active={accountId === a.id} onPress={() => setAccountId(a.id)}/>)}</View>
    <Label>Category</Label><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>{cats.map((cat) => <Chip key={cat.id} label={cat.name} active={categoryId === cat.id} onPress={() => setCategoryId(cat.id)}/>)}</View>
    <Label>Frequency</Label><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>{(["weekly", "monthly", "yearly"] as RecurringFrequency[]).map((f) => <Chip key={f} label={f[0].toUpperCase() + f.slice(1)} active={frequency === f} onPress={() => setFrequency(f)}/>)}</View>
    <Field label="Next due date (YYYY-MM-DD)" value={nextDate} onChangeText={setNextDate} placeholder="2026-12-01" autoCapitalize="none"/>
    {!isDateKey(nextDate) && <Text style={{ color: c.neg, fontSize: 12, marginBottom: 12 }}>Enter a valid date in YYYY-MM-DD format.</Text>}
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 14, marginVertical: 10, borderRadius: 16, backgroundColor: c.card, borderWidth: 1, borderColor: c.border }}>
      <View style={{ flex: 1, paddingRight: 12, gap: 3 }}><Text style={{ color: c.text, fontWeight: "700", fontSize: 13 }}>Remind me on the due date</Text><Text style={{ color: c.faint, fontSize: 11 }}>A local reminder scheduled for 9:00 AM. Your device may delay delivery; Finora will not pay or record it automatically.</Text></View>
      <Switch value={reminderEnabled} onValueChange={setReminderEnabled} trackColor={{ false: c.cardSoft, true: c.accentDeep }} thumbColor={reminderEnabled ? c.accent : c.muted}/>
    </View>
    <Button title={existing ? "Save schedule" : "Create schedule"} onPress={() => { void save(); }} disabled={!valid}/>
  </ScrollView></Screen>;
}
