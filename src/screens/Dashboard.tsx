import React, { useEffect, useMemo, useRef, useState } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation, useScrollToTop } from "@react-navigation/native";
import { Button, Card, Delta, Empty, IconTile, Label, Screen, Sparkline } from "../components/ui";
import { monthlySpendForCategory, netWorthSeries, useStore } from "../store";
import { dateKey, day, greeting, money, monthKey } from "../lib/format";
import { c, getThemeMode, num } from "../theme";
import { convertToBase } from "../lib/finance";

export default function Dashboard() {
  const nav = useNavigation<any>();
  const { data, netWorth, balanceInBase } = useStore();
  const [, setClockTick] = useState(0);
  const scrollRef = useRef<any>(null);
  useScrollToTop(scrollRef);
  useEffect(() => {
    const timer = setInterval(() => setClockTick((tick) => tick + 1), 60_000);
    return () => clearInterval(timer);
  }, []);
  const m = (n: number) => money(n, data.currency);
  const series = useMemo(() => netWorthSeries(data, netWorth), [data, netWorth]);
  const change = (series[series.length - 1] ?? netWorth) - (series[0] ?? netWorth);
  const hasHistory = data.accounts.length > 0;
  const sum = (type: string) => data.accounts.filter((a) => a.type === type).reduce((total, a) => total + balanceInBase(a), 0);
  const now = new Date();
  const currentMonth = monthKey(now);
  const month = data.txns.filter((t) => dateKey(new Date(t.date)).slice(0, 7) === currentMonth);
  const accountMap = new Map(data.accounts.map((account) => [account.id, account]));
  const baseValue = (txn: typeof data.txns[number]) => convertToBase(txn.amount, accountMap.get(txn.accountId)?.currency || data.currency, data.currency, data.exchangeRates);
  const income = month.filter((t) => t.kind === "income").reduce((s, t) => s + baseValue(t), 0);
  const expenses = month.filter((t) => t.kind === "expense").reduce((s, t) => s + baseValue(t), 0);
  const topCategories = data.categories.map((cat) => ({ cat, total: month.filter((t) => t.kind === "expense" && t.categoryId === cat.id).reduce((s, t) => s + baseValue(t), 0) })).filter((x) => x.total > 0).sort((a, b) => b.total - a.total).slice(0, 4);
  const missingRates = [...new Set(data.accounts.map((a) => a.currency || data.currency).filter((code) => code !== data.currency && !(data.exchangeRates[code] > 0)))];
  const budgets = data.budgets.filter((b) => b.month === currentMonth).slice(0, 3);
  const goals = [...data.goals].sort((a, b) => (a.targetAmount - a.savedAmount) - (b.targetAmount - b.savedAmount)).slice(0, 2);
  const totalBudget = data.budgets.filter((b) => b.month === currentMonth).reduce((s, b) => s + b.amount, 0);
  const totalBudgetSpend = data.budgets.filter((b) => b.month === currentMonth).reduce((s, b) => s + monthlySpendForCategory(data, b.categoryId, currentMonth), 0);

  return <Screen><SafeAreaView style={{ flex: 1 }} edges={["top"]}><ScrollView ref={scrollRef} contentContainerStyle={{ padding: 20, paddingBottom: 120, gap: 14 }}>
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
      <View><Text style={{ color: c.text, fontSize: 27, fontWeight: "700" }}>{data.displayName?.trim() ? `Hi, ${data.displayName.trim().split(/\s+/)[0]}` : greeting()}</Text><Text style={{ color: c.muted, fontSize: 13, marginTop: 3 }}>{now.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</Text></View>
      <Pressable onPress={() => nav.navigate("Settings")} accessibilityRole="button" accessibilityLabel="Settings" style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: getThemeMode() === "light" ? "#F4F8FC" : c.cardAlt, alignItems: "center", justifyContent: "center" }}><Image source={require("../../assets/finora-logo.png")} resizeMode="contain" fadeDuration={0} style={{ width: 30, height: 30 }}/></Pressable>
    </View>

    <LinearGradient colors={[c.heroTop, c.heroBottom]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 24, padding: 17, paddingBottom: 0, borderWidth: 1.6, borderColor: c.heroBorder, overflow: "hidden" }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}><Label>Net worth</Label><Text style={{ color: c.muted, fontSize: 11 }}>All accounts</Text></View>
      <Text style={[{ color: c.text, fontSize: 34, fontWeight: "700" }, num]}>{m(netWorth)}</Text>
      <View style={{ marginTop: 5 }}><Delta value={change} label="over 30 days" fmt={m}/></View>
      <View style={{ marginTop: 12, marginBottom: 2, paddingHorizontal: 5 }}><Sparkline values={series} color={change >= 0 ? (getThemeMode() === "light" ? "#15803D" : c.pos) : c.neg} height={78}/></View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", paddingBottom: 12 }}><Text style={{ color: c.muted, fontSize: 10 }}>30 days ago</Text><Text style={{ color: c.muted, fontSize: 10 }}>Today</Text></View>
      {!hasHistory ? <Text style={{ color: c.muted, fontSize: 11, paddingBottom: 13 }}>Add an account to begin tracking your net worth.</Text> : missingRates.length > 0 ? <Text style={{ color: c.amber, fontSize: 10, paddingBottom: 12 }}>Add exchange rates for {missingRates.join(", ")} in Settings to include every account.</Text> : null}
    </LinearGradient>

    {data.accounts.length === 0 ? <Card><Empty icon="wallet-outline" title="Start with an account" body="Add a bank, cash or savings account. You can enter its balance manually; no bank connection is needed."/><Button title="Add first account" onPress={() => nav.navigate("AddAccount")}/></Card> : <>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Pressable onPress={() => nav.navigate("Accounts")} style={{ flex: 1 }}><Card><Label>Cash & bank</Label><Text style={[{ color: c.text, fontSize: 18, fontWeight: "700" }, num]}>{m(sum("cash") + sum("bank"))}</Text></Card></Pressable>
        <Pressable onPress={() => nav.navigate("Accounts")} style={{ flex: 1 }}><Card><Label>Savings</Label><Text style={[{ color: c.pos, fontSize: 18, fontWeight: "700" }, num]}>{m(sum("savings"))}</Text></Card></Pressable>
      </View>
      <Pressable onPress={() => nav.navigate("Accounts")}><Card style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><View><Label>Outstanding debt</Label><Text style={[{ color: c.neg, fontSize: 19, fontWeight: "700" }, num]}>{m(sum("debt"))}</Text></View><Text style={{ color: getThemeMode() === "light" ? "#6B5CD6" : "#6C74F0", fontWeight: "700", fontSize: 12 }}>Manage accounts ›</Text></Card></Pressable>
    </>}

    <Card>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}><Text style={{ color: c.text, fontSize: 16, fontWeight: "700" }}>This month</Text><Text style={{ color: c.faint, fontSize: 11 }}>{now.toLocaleDateString("en-IN", { month: "long" })}</Text></View>
      {[{ title: "Income", value: income, color: c.pos }, { title: "Expenses", value: expenses, color: c.neg }].map((item) => <View key={item.title} style={{ marginBottom: 13 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 6 }}><Text style={{ color: c.muted, fontSize: 13 }}>{item.title}</Text><Text style={[{ color: item.color, fontSize: 14, fontWeight: "700" }, num]}>{m(item.value)}</Text></View>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: c.track, overflow: "hidden" }}><View style={{ height: 6, borderRadius: 3, backgroundColor: item.color, width: `${Math.min(100, (item.value / Math.max(income, expenses, 1)) * 100)}%` }}/></View>
      </View>)}
      <Text style={{ color: c.faint, fontSize: 11 }}>{income - expenses >= 0 ? `${m(income - expenses)} net positive this month` : `${m(Math.abs(income - expenses))} more spent than earned`}</Text>
    </Card>

    {budgets.length > 0 ? <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}><Text style={{ color: c.text, fontSize: 16, fontWeight: "700" }}>Budget check-in</Text><Pressable onPress={() => nav.navigate("Budgets")}><Text style={{ color: c.accent, fontSize: 12, fontWeight: "700" }}>See all</Text></Pressable></View>
      <Text style={{ color: c.muted, fontSize: 12 }}>{m(totalBudgetSpend)} of {m(totalBudget)} used across your monthly budgets</Text>
      {budgets.map((budget) => { const cat = data.categories.find((x) => x.id === budget.categoryId); const spent = monthlySpendForCategory(data, budget.categoryId, currentMonth); const pct = Math.min(100, spent / Math.max(1, budget.amount) * 100); return <View key={budget.id} style={{ gap: 5 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}><Text style={{ color: c.text, fontSize: 12, fontWeight: "600" }}>{cat?.name ?? "Category"}</Text><Text style={{ color: c.muted, fontSize: 11 }}>{m(spent)} / {m(budget.amount)}</Text></View>
        <View style={{ height: 6, borderRadius: 4, backgroundColor: c.track, overflow: "hidden" }}><View style={{ width: `${pct}%`, height: 6, backgroundColor: pct >= 100 ? c.neg : c.pos }}/></View>
      </View>; })}
    </Card> : <Pressable onPress={() => nav.navigate("Budgets")}><Card style={{ flexDirection: "row", alignItems: "center", gap: 12 }}><IconTile name="speedometer-outline" color="#D6A34D"/><View style={{ flex: 1 }}><Text style={{ color: c.text, fontWeight: "700" }}>Set a monthly budget</Text><Text style={{ color: c.faint, fontSize: 11, marginTop: 3 }}>Choose spending limits for the categories that matter.</Text></View><Text style={{ color: c.accent }}>›</Text></Card></Pressable>}

    {goals.length > 0 ? <Card style={{ gap: 12 }}><View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}><Text style={{ color: c.text, fontSize: 16, fontWeight: "700" }}>Savings goals</Text><Pressable onPress={() => nav.navigate("Goals")}><Text style={{ color: c.accent, fontSize: 12, fontWeight: "700" }}>See all</Text></Pressable></View>
      {goals.map((goal) => { const pct = Math.min(100, goal.savedAmount / Math.max(1, goal.targetAmount) * 100); return <View key={goal.id} style={{ gap: 6 }}><View style={{ flexDirection: "row", justifyContent: "space-between" }}><Text style={{ color: c.text, fontWeight: "600", fontSize: 13 }}>{goal.name}</Text><Text style={{ color: c.muted, fontSize: 11 }}>{Math.round(pct)}%</Text></View><View style={{ height: 7, borderRadius: 4, backgroundColor: c.track, overflow: "hidden" }}><View style={{ width: `${pct}%`, height: 7, backgroundColor: goal.color }}/></View><Text style={{ color: c.faint, fontSize: 11 }}>{m(goal.savedAmount)} saved of {m(goal.targetAmount)}</Text></View>; })}
    </Card> : <Pressable onPress={() => nav.navigate("Goals")}><Card style={{ flexDirection: "row", alignItems: "center", gap: 12 }}><IconTile name="flag-outline" color="#35C59A"/><View style={{ flex: 1 }}><Text style={{ color: c.text, fontWeight: "700" }}>Create a savings goal</Text><Text style={{ color: c.faint, fontSize: 11, marginTop: 3 }}>Track progress towards a goal, one step at a time.</Text></View><Text style={{ color: c.accent }}>›</Text></Card></Pressable>}

    {topCategories.length > 0 && <Card style={{ gap: 12 }}><Text style={{ color: c.text, fontSize: 16, fontWeight: "700" }}>Top spending</Text>{topCategories.map(({ cat, total }) => <View key={cat.id} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><IconTile name={cat.icon} color={cat.color} size={34}/><View style={{ flex: 1 }}><View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 5 }}><Text style={{ color: c.text, fontSize: 13, fontWeight: "600" }}>{cat.name}</Text><Text style={{ color: c.muted, fontSize: 12 }}>{m(total)}</Text></View><View style={{ height: 5, borderRadius: 4, backgroundColor: c.track, overflow: "hidden" }}><View style={{ height: 5, width: `${total / topCategories[0].total * 100}%`, backgroundColor: cat.color }}/></View></View></View>)}</Card>}

    {data.txns.length > 0 && <Card style={{ gap: 12 }}><View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}><Text style={{ color: c.text, fontSize: 16, fontWeight: "700" }}>Recent transactions</Text><Pressable onPress={() => nav.navigate("Transactions")}><Text style={{ color: c.accent, fontSize: 12, fontWeight: "700" }}>View all</Text></Pressable></View>{data.txns.slice(0, 4).map((t) => { const cat = data.categories.find((x) => x.id === t.categoryId); return <View key={t.id} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><IconTile name={t.kind === "transfer" ? "swap-horizontal-outline" : cat?.icon ?? "ellipsis-horizontal"} color={t.kind === "transfer" ? c.accent : cat?.color ?? c.muted} size={34}/><View style={{ flex: 1 }}><Text style={{ color: c.text, fontSize: 13, fontWeight: "600" }}>{t.kind === "transfer" ? "Account transfer" : t.note || cat?.name}</Text><Text style={{ color: c.faint, fontSize: 11, marginTop: 2 }}>{day(t.date)}</Text></View><Text style={[{ color: t.kind === "income" ? c.pos : t.kind === "transfer" ? c.accent : c.text, fontWeight: "700", fontSize: 13 }, num]}>{t.kind === "income" ? "+" : t.kind === "expense" ? "−" : ""}{m(t.amount)}</Text></View>; })}</Card>}
  </ScrollView></SafeAreaView></Screen>;
}
