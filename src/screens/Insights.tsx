import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Card, Empty, IconTile, Label, Screen } from "../components/ui";
import { monthlySpendForCategory, useStore } from "../store";
import { categoryBreakdown, monthlyTrend, summarizeRange } from "../lib/insights";
import { dateKey, money } from "../lib/format";
import { brandGradient, c, num } from "../theme";

type ReportMode = "month" | "year";

export default function Insights() {
  const { data } = useStore();
  const [mode, setMode] = useState<ReportMode>("month");
  const [periodDate, setPeriodDate] = useState(() => new Date());
  const monthStart = new Date(periodDate.getFullYear(), periodDate.getMonth(), 1);
  const start = mode === "month" ? monthStart : new Date(periodDate.getFullYear(), 0, 1);
  const end = mode === "month" ? new Date(periodDate.getFullYear(), periodDate.getMonth() + 1, 0) : new Date(periodDate.getFullYear(), 11, 31);
  const from = dateKey(start);
  const to = dateKey(end);
  const fxContext = { accounts: data.accounts, baseCurrency: data.currency, rates: data.exchangeRates };
  const totals = useMemo(() => summarizeRange(data.txns, from, to, fxContext), [data.txns, data.accounts, data.currency, data.exchangeRates, from, to]);
  const priorStart = mode === "month" ? new Date(start.getFullYear(), start.getMonth() - 1, 1) : new Date(start.getFullYear() - 1, 0, 1);
  const priorEnd = mode === "month" ? new Date(start.getFullYear(), start.getMonth(), 0) : new Date(start.getFullYear() - 1, 11, 31);
  const prior = useMemo(() => summarizeRange(data.txns, dateKey(priorStart), dateKey(priorEnd), fxContext), [data.txns, data.accounts, data.currency, data.exchangeRates, priorStart.getTime(), priorEnd.getTime()]);
  const trend = useMemo(() => monthlyTrend(data.txns, mode === "month" ? 6 : 12, mode === "month" ? start : new Date(start.getFullYear(), 11, 1), fxContext), [data.txns, data.accounts, data.currency, data.exchangeRates, mode, from]);
  const categories = useMemo(() => categoryBreakdown(data.txns, data.categories, from, to, fxContext), [data.txns, data.categories, data.accounts, data.currency, data.exchangeRates, from, to]);
  const budgets = data.budgets.filter((budget) => mode === "month" && budget.month === from.slice(0, 7));
  const upcoming = data.recurring.filter((item) => item.active && item.nextDate >= dateKey(new Date()) && item.nextDate <= dateKey(new Date(Date.now() + 30 * 86400000))).sort((a, b) => a.nextDate.localeCompare(b.nextDate)).slice(0, 5);
  const m = (amount: number) => money(amount, data.currency);
  const periodLabel = mode === "month" ? start.toLocaleDateString("en-IN", { month: "long", year: "numeric" }) : String(start.getFullYear());
  const changeLabel = (current: number, previous: number) => {
    if (previous === 0) return current === 0 ? "No change from previous period" : "No previous-period data";
    const pct = ((current - previous) / Math.abs(previous)) * 100;
    return `${pct >= 0 ? "+" : "−"}${Math.abs(pct).toFixed(0)}% vs previous ${mode}`;
  };
  const shiftPeriod = (step: number) => setPeriodDate((current) => new Date(current.getFullYear(), current.getMonth() + (mode === "month" ? step : step * 12), 1));
  const maxBar = Math.max(1, ...trend.flatMap((item) => [item.income, item.expense]));
  const totalCategorySpend = categories.reduce((sum, item) => sum + item.amount, 0);

  return <Screen><SafeAreaView style={{ flex: 1 }} edges={["top"]}>
    <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 124, gap: 14 }}>
      <View style={{ gap: 4 }}><Text style={{ color: c.text, fontSize: 28, fontWeight: "800" }}>Reports & insights</Text><Text style={{ color: c.muted, fontSize: 13 }}>Understand where your money goes.</Text></View>

      <Card style={{ gap: 14 }}>
        <View style={{ flexDirection: "row", backgroundColor: c.cardAlt, borderRadius: 14, padding: 4 }}>
          {(["month", "year"] as ReportMode[]).map((item) => <Pressable key={item} onPress={() => setMode(item)} style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 10, borderRadius: 11, overflow: "hidden" }}>{mode === item ? <LinearGradient colors={[...brandGradient]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill}/> : null}<Text style={{ color: mode === item ? "#fff" : c.muted, fontWeight: "800", fontSize: 13 }}>{item === "month" ? "Monthly" : "Yearly"}</Text></Pressable>)}
        </View>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Pressable onPress={() => shiftPeriod(-1)} style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: c.cardAlt, alignItems: "center", justifyContent: "center" }}><Text style={{ color: c.text, fontSize: 21 }}>‹</Text></Pressable>
          <Text style={{ color: c.text, fontSize: 16, fontWeight: "800" }}>{periodLabel}</Text>
          <Pressable onPress={() => shiftPeriod(1)} style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: c.cardAlt, alignItems: "center", justifyContent: "center" }}><Text style={{ color: c.text, fontSize: 21 }}>›</Text></Pressable>
        </View>
      </Card>

      <View style={{ flexDirection: "row", gap: 9 }}>
        <Card style={{ flex: 1, gap: 5 }}><Label>Income</Label><Text style={[{ color: c.pos, fontSize: 17, fontWeight: "800" }, num]}>{m(totals.income)}</Text><Text style={{ color: c.faint, fontSize: 10 }}>{changeLabel(totals.income, prior.income)}</Text></Card>
        <Card style={{ flex: 1, gap: 5 }}><Label>Expenses</Label><Text style={[{ color: c.neg, fontSize: 17, fontWeight: "800" }, num]}>{m(totals.expense)}</Text><Text style={{ color: c.faint, fontSize: 10 }}>{changeLabel(totals.expense, prior.expense)}</Text></Card>
      </View>
      <Card style={{ gap: 5 }}><Label>Net cash flow</Label><Text style={[{ color: totals.net >= 0 ? c.pos : c.neg, fontSize: 29, fontWeight: "800" }, num]}>{totals.net < 0 ? "−" : ""}{m(Math.abs(totals.net))}</Text><Text style={{ color: c.faint, fontSize: 11 }}>{totals.count} income and expense entries · transfers are excluded</Text></Card>

      <Card style={{ gap: 13 }}>
        <View><Text style={{ color: c.text, fontSize: 16, fontWeight: "800" }}>{mode === "month" ? "Six-month cash flow" : "Year at a glance"}</Text><Text style={{ color: c.faint, fontSize: 11, marginTop: 3 }}>Income and expenses by month</Text></View>
        <View style={{ height: 154, flexDirection: "row", alignItems: "flex-end", gap: 7, paddingTop: 8, paddingHorizontal: 8, paddingBottom: 6, borderRadius: 14, backgroundColor: c.chartSurface, borderWidth: 1, borderColor: c.chartBorder }}>
          {trend.map((item) => <View key={item.key} style={{ flex: 1, alignItems: "center", justifyContent: "flex-end", height: "100%", gap: 5 }}>
            <View style={{ width: "100%", flex: 1, flexDirection: "row", alignItems: "flex-end", justifyContent: "center", gap: 3 }}>
              <View style={{ width: "38%", height: item.income > 0 ? `${Math.max(4, item.income / maxBar * 100)}%` : "0%", borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: c.pos }}/>
              <View style={{ width: "38%", height: item.expense > 0 ? `${Math.max(4, item.expense / maxBar * 100)}%` : "0%", borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: c.neg }}/>
            </View>
            <Text style={{ color: c.faint, fontSize: 9 }}>{item.label}</Text>
          </View>)}
        </View>
        <View style={{ flexDirection: "row", justifyContent: "center", gap: 18 }}><View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.pos }}/><Text style={{ color: c.muted, fontSize: 10 }}>Income</Text></View><View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.neg }}/><Text style={{ color: c.muted, fontSize: 10 }}>Expenses</Text></View></View>
      </Card>

      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}><Text style={{ color: c.text, fontSize: 16, fontWeight: "800" }}>Spending by category</Text><Text style={{ color: c.faint, fontSize: 11 }}>{m(totalCategorySpend)}</Text></View>
        {categories.length === 0 ? <Empty icon="pie-chart-outline" title="No spending recorded" body="Expense categories will appear here after you add transactions."/> : categories.slice(0, 7).map(({ category, amount }) => <View key={category.id} style={{ gap: 6 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><IconTile name={category.icon} color={category.color} size={32}/><Text style={{ flex: 1, color: c.text, fontSize: 12, fontWeight: "700" }}>{category.name}</Text><Text style={[{ color: c.muted, fontSize: 12, fontWeight: "700" }, num]}>{m(amount)}</Text></View>
          <View style={{ height: 6, backgroundColor: c.cardAlt, borderRadius: 4, overflow: "hidden" }}><View style={{ height: 6, width: `${Math.min(100, amount / Math.max(totalCategorySpend, 1) * 100)}%`, backgroundColor: category.color, borderRadius: 4 }}/></View>
        </View>)}
      </Card>

      {mode === "month" && budgets.length > 0 ? <Card style={{ gap: 12 }}><Text style={{ color: c.text, fontSize: 16, fontWeight: "800" }}>Budget utilisation</Text>{budgets.map((budget) => { const cat = data.categories.find((item) => item.id === budget.categoryId); const used = monthlySpendForCategory(data, budget.categoryId, budget.month); const pct = used / Math.max(1, budget.amount); return <View key={budget.id} style={{ gap: 6 }}><View style={{ flexDirection: "row", justifyContent: "space-between" }}><Text style={{ color: c.text, fontSize: 12, fontWeight: "700" }}>{cat?.name ?? "Category"}</Text><Text style={{ color: pct > 1 ? c.neg : c.muted, fontSize: 11 }}>{m(used)} / {m(budget.amount)}</Text></View><View style={{ height: 7, backgroundColor: c.cardAlt, borderRadius: 4, overflow: "hidden" }}><View style={{ height: 7, width: `${Math.min(100, pct * 100)}%`, backgroundColor: pct > 1 ? c.neg : c.teal }}/></View></View>; })}</Card> : null}

      <Card style={{ gap: 12 }}><Text style={{ color: c.text, fontSize: 16, fontWeight: "800" }}>Savings goals</Text>{data.goals.length === 0 ? <Text style={{ color: c.faint, fontSize: 12 }}>Create a savings goal under Plan to track progress here.</Text> : data.goals.map((goal) => { const pct = Math.max(0, Math.min(100, goal.savedAmount / Math.max(goal.targetAmount, 1) * 100)); return <View key={goal.id} style={{ gap: 6 }}><View style={{ flexDirection: "row", justifyContent: "space-between" }}><Text style={{ color: c.text, fontSize: 12, fontWeight: "700" }}>{goal.name}</Text><Text style={{ color: c.muted, fontSize: 11 }}>{Math.round(pct)}%</Text></View><View style={{ height: 7, backgroundColor: c.cardAlt, borderRadius: 4, overflow: "hidden" }}><View style={{ height: 7, width: `${pct}%`, backgroundColor: goal.color }}/></View><Text style={{ color: c.faint, fontSize: 10 }}>{m(goal.savedAmount)} saved of {m(goal.targetAmount)}</Text></View>; })}</Card>

      <Card style={{ gap: 10 }}><Text style={{ color: c.text, fontSize: 16, fontWeight: "800" }}>Upcoming payments</Text>{upcoming.length === 0 ? <Text style={{ color: c.faint, fontSize: 12 }}>No recurring payments are due in the next 30 days.</Text> : upcoming.map((item) => <View key={item.id} style={{ flexDirection: "row", alignItems: "center", gap: 9 }}><IconTile name="calendar-outline" color={item.kind === "income" ? c.pos : c.amber} size={34}/><View style={{ flex: 1 }}><Text style={{ color: c.text, fontSize: 12, fontWeight: "700" }}>{item.title}</Text><Text style={{ color: c.faint, fontSize: 10 }}>{item.nextDate}</Text></View><Text style={[{ color: item.kind === "income" ? c.pos : c.text, fontSize: 12, fontWeight: "700" }, num]}>{money(item.amount, data.accounts.find((a) => a.id === item.accountId)?.currency || data.currency)}</Text></View>)}</Card>
    </ScrollView>
  </SafeAreaView></Screen>;
}
