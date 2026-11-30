import React, { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { Button, Chip, Field, Label, Screen } from "../components/ui";
import { useStore } from "../store";
import { isDateKey } from "../lib/format";
import { c } from "../theme";

const COLORS = ["#35C59A", "#55A9D6", "#B49AF5", "#D6A34D", "#E08D79", "#6FA7A0"];

export default function AddGoal() {
  const nav = useNavigation<any>();
  const route = useRoute<any>();
  const { data, saveGoal } = useStore();
  const id = route.params?.goalId as string | undefined;
  const existing = id ? data.goals.find((g) => g.id === id) : undefined;
  const [name, setName] = useState(existing?.name ?? "");
  const [target, setTarget] = useState(existing ? String(existing.targetAmount) : "");
  const [saved, setSaved] = useState(existing ? String(existing.savedAmount) : "0");
  const [targetDate, setTargetDate] = useState(existing?.targetDate ?? "");
  const [color, setColor] = useState(existing?.color ?? COLORS[0]);
  const validDate = !targetDate || isDateKey(targetDate);
  const valid = !!name.trim() && Number(target) > 0 && Number.isFinite(Number(target)) && Number(saved) >= 0 && Number.isFinite(Number(saved)) && validDate;
  const save = () => { if (!valid) return; saveGoal({ name: name.trim(), targetAmount: Number(target), savedAmount: Number(saved), targetDate: targetDate || undefined, color }, id); nav.goBack(); };

  return <Screen><ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
    <Text style={{ color: c.muted, fontSize: 13, lineHeight: 19, marginBottom: 18 }}>Track your progress towards a target. Updating a goal does not move money between your accounts.</Text>
    <Field label="Goal name" value={name} onChangeText={setName} placeholder="e.g. Emergency fund" autoFocus={!existing}/>
    <Field label="Target amount" value={target} onChangeText={setTarget} placeholder="0.00" keyboardType="decimal-pad"/>
    <Field label="Already saved" value={saved} onChangeText={setSaved} placeholder="0.00" keyboardType="decimal-pad"/>
    <Field label="Target date (optional, YYYY-MM-DD)" value={targetDate} onChangeText={setTargetDate} placeholder="2027-06-30" autoCapitalize="none"/>
    {!validDate && <Text style={{ color: c.neg, fontSize: 12, marginBottom: 10 }}>Enter a valid date in YYYY-MM-DD format.</Text>}
    <Label>Colour</Label>
    <View style={{ flexDirection: "row", gap: 12, marginBottom: 22 }}>{COLORS.map((item) => <Pressable key={item} onPress={() => setColor(item)} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: item, borderWidth: color === item ? 3 : 0, borderColor: c.text }}/>)}</View>
    <Button title={existing ? "Save goal" : "Create goal"} onPress={save} disabled={!valid}/>
  </ScrollView></Screen>;
}
