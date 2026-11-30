import React, { useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { Button, Card, Empty, IconTile, Screen } from "../components/ui";
import { monthlySpendForCategory, useStore } from "../store";
import { money, monthKey } from "../lib/format";
import { c, num } from "../theme";

export default function Budgets() {
  const nav = useNavigation<any>();
  const { data, removeBudget } = useStore();
  const [month, setMonth] = useState(monthKey());
  const items = useMemo(() => data.budgets.filter((b) => b.month === month).sort((a, b) => a.categoryId.localeCompare(b.categoryId)), [data.budgets, month]);
  const moveMonth = (direction: number) => {
    const d = new Date(`${month}-01T12:00:00`);
    d.setMonth(d.getMonth() + direction);
    setMonth(monthKey(d));
  };
  const label = new Date(`${month}-01T12:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

  return <Screen><SafeAreaView style={{ flex: 1 }} edges={["top"]}>
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120, gap: 14 }}>
      <Text style={{ color: c.text, fontSize: 28, fontWeight: "700" }}>Monthly budgets</Text>
      <Card style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Pressable onPress={() => moveMonth(-1)}><Text style={{ color: c.accent, fontSize: 24, paddingHorizontal: 10 }}>‹</Text></Pressable>
        <Text style={{ color: c.text, fontWeight: "700", fontSize: 16 }}>{label}</Text>
        <Pressable onPress={() => moveMonth(1)}><Text style={{ color: c.accent, fontSize: 24, paddingHorizontal: 10 }}>›</Text></Pressable>
      </Card>
      {items.length === 0 ? <Card><Empty icon="speedometer-outline" title="No budgets for this month" body="Set a monthly limit for a category. Finora will compare it with your recorded expenses."/></Card> : items.map((budget) => {
        const category = data.categories.find((cat) => cat.id === budget.categoryId);
        const spent = monthlySpendForCategory(data, budget.categoryId, month);
        const ratio = budget.amount > 0 ? spent / budget.amount : 0;
        const color = ratio >= 1 ? c.neg : ratio >= 0.8 ? "#D6A34D" : c.pos;
        return <Pressable key={budget.id} onPress={() => nav.navigate("AddBudget", { budgetId: budget.id })} onLongPress={() => Alert.alert("Remove budget?", `Remove the ${category?.name ?? "category"} budget for ${label}?`, [{ text: "Cancel", style: "cancel" }, { text: "Remove", style: "destructive", onPress: () => removeBudget(budget.id) }])}>
          <Card style={{ gap: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <IconTile name={category?.icon ?? "grid-outline"} color={category?.color ?? c.muted} size={40}/>
              <View style={{ flex: 1 }}><Text style={{ color: c.text, fontWeight: "700", fontSize: 15 }}>{category?.name ?? "Category"}</Text><Text style={{ color: c.faint, fontSize: 11, marginTop: 3 }}>Tap to edit · Hold to remove</Text></View>
              <Text style={[{ color: c.text, fontWeight: "700" }, num]}>{money(spent, data.currency)}</Text>
            </View>
            <View style={{ height: 8, borderRadius: 5, backgroundColor: c.cardAlt, overflow: "hidden" }}><View style={{ height: 8, width: `${Math.min(100, ratio * 100)}%`, backgroundColor: color, borderRadius: 5 }}/></View>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ color, fontSize: 12, fontWeight: "700" }}>{ratio >= 1 ? `${money(spent - budget.amount, data.currency)} over budget` : `${money(budget.amount - spent, data.currency)} remaining`}</Text>
              <Text style={{ color: c.faint, fontSize: 12 }}>of {money(budget.amount, data.currency)}</Text>
            </View>
          </Card>
        </Pressable>;
      })}
      <Button title="Add a budget" onPress={() => nav.navigate("AddBudget", { month })}/>
    </ScrollView>
  </SafeAreaView></Screen>;
}
