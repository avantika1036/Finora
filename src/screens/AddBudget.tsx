import React, { useMemo, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { Button, Chip, Field, Label, Screen } from "../components/ui";
import { useStore } from "../store";
import { monthKey } from "../lib/format";
import { c } from "../theme";

export default function AddBudget() {
  const nav = useNavigation<any>();
  const route = useRoute<any>();
  const { data, saveBudget } = useStore();
  const id = route.params?.budgetId as string | undefined;
  const existing = id ? data.budgets.find((b) => b.id === id) : undefined;
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? data.categories.find((cat) => cat.kind === "expense")?.id ?? "");
  const [amount, setAmount] = useState(existing ? String(existing.amount) : "");
  const [month, setMonth] = useState(existing?.month ?? route.params?.month ?? monthKey());
  const cats = useMemo(() => data.categories.filter((cat) => cat.kind === "expense"), [data.categories]);
  const validMonth = /^\d{4}-\d{2}$/.test(month) && Number(month.slice(5, 7)) >= 1 && Number(month.slice(5, 7)) <= 12;
  const valid = !!categoryId && Number(amount) > 0 && Number.isFinite(Number(amount)) && validMonth;
  const save = () => { if (!valid) return; saveBudget({ categoryId, amount: Number(amount), month }, id); nav.goBack(); };

  return <Screen><ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
    <Text style={{ color: c.muted, fontSize: 13, lineHeight: 19, marginBottom: 18 }}>Choose a category and the maximum amount you want to spend during that month.</Text>
    <Label>Category</Label>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 9, marginBottom: 18 }}>
      {cats.map((cat) => <Chip key={cat.id} label={cat.name} active={categoryId === cat.id} onPress={() => setCategoryId(cat.id)}/>)}
    </View>
    <Field label="Monthly limit" value={amount} onChangeText={setAmount} placeholder="0.00" keyboardType="decimal-pad"/>
    <Field label="Month (YYYY-MM)" value={month} onChangeText={setMonth} placeholder="2026-11" autoCapitalize="none"/>
    {!validMonth && <Text style={{ color: c.neg, fontSize: 12, marginBottom: 10 }}>Enter a month in YYYY-MM format.</Text>}
    <Button title={existing ? "Save budget" : "Create budget"} onPress={save} disabled={!valid}/>
  </ScrollView></Screen>;
}
