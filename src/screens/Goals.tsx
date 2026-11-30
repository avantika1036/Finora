import React from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { Button, Card, Empty, Screen } from "../components/ui";
import { useStore } from "../store";
import { money } from "../lib/format";
import { c, num } from "../theme";

export default function Goals() {
  const nav = useNavigation<any>();
  const { data, removeGoal } = useStore();
  return <Screen><SafeAreaView style={{ flex: 1 }} edges={["top"]}>
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120, gap: 14 }}>
      <Text style={{ color: c.text, fontSize: 28, fontWeight: "700" }}>Savings goals</Text>
      <Text style={{ color: c.muted, fontSize: 13, lineHeight: 19, marginTop: -8 }}>Give your savings a purpose and track how close you are.</Text>
      {data.goals.length === 0 ? <Card><Empty icon="flag-outline" title="No savings goals yet" body="Create a goal for a trip, a new device, an emergency fund or anything you are saving for."/></Card> : data.goals.map((goal) => {
        const pct = goal.targetAmount > 0 ? Math.min(100, (goal.savedAmount / goal.targetAmount) * 100) : 0;
        return <Pressable key={goal.id} onPress={() => nav.navigate("AddGoal", { goalId: goal.id })} onLongPress={() => Alert.alert("Delete goal?", `Remove ${goal.name}?`, [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: () => removeGoal(goal.id) }])}>
          <Card style={{ gap: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: goal.color + "25", alignItems: "center", justifyContent: "center" }}><View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: goal.color }}/></View>
              <View style={{ flex: 1 }}><Text style={{ color: c.text, fontWeight: "700", fontSize: 15 }}>{goal.name}</Text><Text style={{ color: c.faint, fontSize: 11, marginTop: 3 }}>{goal.targetDate ? `Target ${goal.targetDate}` : "No target date"} · Tap to update</Text></View>
              <Text style={{ color: goal.color, fontWeight: "700", fontSize: 13 }}>{Math.round(pct)}%</Text>
            </View>
            <View style={{ height: 9, borderRadius: 6, backgroundColor: c.cardAlt, overflow: "hidden" }}><View style={{ height: 9, width: `${pct}%`, backgroundColor: goal.color, borderRadius: 6 }}/></View>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={[{ color: c.text, fontWeight: "700" }, num]}>{money(goal.savedAmount, data.currency)} saved</Text>
              <Text style={{ color: c.faint, fontSize: 12 }}>of {money(goal.targetAmount, data.currency)}</Text>
            </View>
          </Card>
        </Pressable>;
      })}
      <Button title="Create a savings goal" onPress={() => nav.navigate("AddGoal")}/>
    </ScrollView>
  </SafeAreaView></Screen>;
}
