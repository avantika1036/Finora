import React, { useRef } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation, useScrollToTop } from "@react-navigation/native";
import { Card, IconTile, Screen } from "../components/ui";
import { useStore } from "../store";
import { monthKey } from "../lib/format";
import { c } from "../theme";

const links = [
  { route: "Insights", title: "Reports & insights", subtitle: "Monthly and yearly spending, cash flow and progress", icon: "analytics-outline", color: c.teal },
  { route: "Accounts", title: "Accounts", subtitle: "Bank, cash, savings and debt", icon: "wallet-outline", color: "#38BDF8" },
  { route: "Budgets", title: "Monthly budgets", subtitle: "Set spending limits by category", icon: "speedometer-outline", color: "#FBBF24" },
  { route: "Goals", title: "Savings goals", subtitle: "Track progress towards something important", icon: "flag-outline", color: "#34D399" },
  { route: "Recurring", title: "Recurring payments", subtitle: "Keep regular bills and income organised", icon: "calendar-outline", color: "#A78BFA" },
  { route: "Notifications", title: "Notifications", subtitle: "See scheduled payment reminders on this device", icon: "notifications-outline", color: "#F472B6" },
  { route: "Categories", title: "Categories", subtitle: "Make transaction categories your own", icon: "grid-outline", color: "#FB923C" },
];

export default function Plan() {
  const nav = useNavigation<any>();
  const { data } = useStore();
  const scrollRef = useRef<any>(null);
  useScrollToTop(scrollRef);
  return <Screen><SafeAreaView style={{ flex: 1 }} edges={["top"]}>
    <ScrollView ref={scrollRef} contentContainerStyle={{ padding: 20, paddingBottom: 120, gap: 14 }}>
      <Text style={{ color: c.text, fontSize: 28, fontWeight: "700" }}>Plan</Text>
      <Text style={{ color: c.muted, fontSize: 14, lineHeight: 20, marginTop: -8 }}>A few simple tools to stay on top of your money.</Text>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Card style={{ flex: 1, padding: 12 }}><Text numberOfLines={1} adjustsFontSizeToFit style={{ color: c.faint, fontSize: 10, fontWeight: "700" }}>Accounts</Text><Text style={{ color: c.text, fontSize: 23, fontWeight: "700", marginTop: 5 }}>{data.accounts.length}</Text></Card>
        <Card style={{ flex: 1, padding: 12 }}><Text numberOfLines={1} adjustsFontSizeToFit style={{ color: c.faint, fontSize: 10, fontWeight: "700" }}>Goals</Text><Text style={{ color: c.text, fontSize: 23, fontWeight: "700", marginTop: 5 }}>{data.goals.length}</Text></Card>
        <Card style={{ flex: 1, padding: 12 }}><Text numberOfLines={1} adjustsFontSizeToFit style={{ color: c.faint, fontSize: 10, fontWeight: "700" }}>Budgets</Text><Text style={{ color: c.text, fontSize: 23, fontWeight: "700", marginTop: 5 }}>{data.budgets.filter((b) => b.month === monthKey()).length}</Text></Card>
      </View>
      {links.map((item) => <Pressable key={item.route} onPress={() => nav.navigate(item.route)}>
        <Card style={{ flexDirection: "row", alignItems: "center", gap: 13, paddingVertical: 14 }}>
          <IconTile name={item.icon} color={item.color} size={46}/>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: c.text, fontSize: 15, fontWeight: "700" }}>{item.title}</Text>
            <Text style={{ color: c.faint, fontSize: 12 }}>{item.subtitle}</Text>
          </View>
          <Text style={{ color: c.faint, fontSize: 22 }}>›</Text>
        </Card>
      </Pressable>)}
    </ScrollView>
  </SafeAreaView></Screen>;
}
