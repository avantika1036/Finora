import React, { useMemo, useRef, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation, useScrollToTop } from "@react-navigation/native";
import { Empty, IconTile, Screen } from "../components/ui";
import { useStore } from "../store";
import { dateKey, isDateKey, money } from "../lib/format";
import { c, getThemeMode, num } from "../theme";

const chipAccent = getThemeMode() === "light" ? "#666CE8" : c.accent;
const chipAccentBorder = getThemeMode() === "light" ? "#4E52C8" : c.accentDeep;

type KindFilter = "all" | "income" | "expense" | "transfer";
type DateFilter = "all" | "7d" | "30d" | "month";

const kindOptions: { key: KindFilter; label: string }[] = [
  { key: "all", label: "All" }, { key: "expense", label: "Expense" },
  { key: "income", label: "Income" }, { key: "transfer", label: "Transfer" },
];
const dateOptions: { key: DateFilter; label: string }[] = [
  { key: "all", label: "All time" }, { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" }, { key: "month", label: "This month" },
];

function FilterGrid<T extends string>({ options, value, onChange }: { options: { key: T; label: string }[]; value: T; onChange: (value: T) => void }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
    {options.map((option) => {
      const active = value === option.key;
      return <Pressable key={option.key} onPress={() => onChange(option.key)} style={{ width: "47.5%", minHeight: 42, paddingHorizontal: 10, borderRadius: 13, borderWidth: 1, borderColor: active ? c.accent : c.border, backgroundColor: active ? c.accentSoft : c.cardAlt, alignItems: "center", justifyContent: "center" }}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.9} style={{ color: active ? c.text : c.muted, fontSize: 12, fontWeight: "700" }}>{option.label}</Text>
      </Pressable>;
    })}
  </View>;
}

export default function Activity() {
  const nav = useNavigation<any>();
  const { data, removeTxn } = useStore();
  const scrollRef = useRef<any>(null);
  useScrollToTop(scrollRef);
  const [filter, setFilter] = useState<KindFilter>("all");
  const [dateFilter, setDateFilter] = useState<DateFilter>("all");
  const [query, setQuery] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [showCustomDates, setShowCustomDates] = useState(false);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [accountFilter, setAccountFilter] = useState("all");

  const rows = useMemo(() => {
    const today = dateKey(new Date());
    const since = new Date();
    if (dateFilter === "7d") since.setDate(since.getDate() - 6);
    if (dateFilter === "30d") since.setDate(since.getDate() - 29);
    const lower = dateFilter === "month" ? `${today.slice(0, 7)}-01` : dateFilter === "all" ? "" : dateKey(since);
    const q = query.trim().toLowerCase();
    return [...data.txns].filter((t) => {
      if (filter !== "all" && t.kind !== filter) return false;
      if (accountFilter !== "all" && t.accountId !== accountFilter && t.toAccountId !== accountFilter) return false;
      const d = dateKey(new Date(t.date));
      if (lower && d < lower) return false;
      if (fromDate && isDateKey(fromDate) && d < fromDate) return false;
      if (toDate && isDateKey(toDate) && d > toDate) return false;
      if (q) {
        const category = data.categories.find((cat) => cat.id === t.categoryId)?.name ?? "Transfer";
        const account = data.accounts.find((a) => a.id === t.accountId)?.name ?? "";
        const destination = data.accounts.find((a) => a.id === t.toAccountId)?.name ?? "";
        if (![t.note, category, account, destination, t.kind].join(" ").toLowerCase().includes(q)) return false;
      }
      return true;
    }).sort((a, b) => b.date.localeCompare(a.date));
  }, [data.txns, data.categories, data.accounts, filter, dateFilter, query, fromDate, toDate, accountFilter]);

  const invalidRange = (fromDate && !isDateKey(fromDate)) || (toDate && !isDateKey(toDate)) || (isDateKey(fromDate) && isDateKey(toDate) && fromDate > toDate);
  const groups = useMemo(() => {
    const map = new Map<string, typeof rows>();
    rows.forEach((t) => {
      const title = new Date(t.date).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
      if (!map.has(title)) map.set(title, []);
      map.get(title)!.push(t);
    });
    return [...map.entries()];
  }, [rows]);

  const deleteTxn = (id: string) => Alert.alert("Delete transaction?", "This will update the affected account balances.", [
    { text: "Cancel", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: () => removeTxn(id) },
  ]);

  return <Screen>
    <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
      <ScrollView ref={scrollRef} contentContainerStyle={{ padding: 18, paddingBottom: 124, gap: 11 }} keyboardShouldPersistTaps="handled">
        <View style={{ marginBottom: 1 }}>
          <Text style={{ color: c.text, fontSize: 28, fontWeight: "700" }}>Transactions</Text>
          <Text style={{ color: c.muted, fontSize: 12, marginTop: 3 }}>{data.txns.length} recorded {data.txns.length === 1 ? "entry" : "entries"}</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <TextInput value={query} onChangeText={setQuery} placeholder="Search transactions" placeholderTextColor={c.faint}
              style={{ height: 46, borderRadius: 14, backgroundColor: getThemeMode() === "light" ? "#F5F8FC" : c.cardSoft, borderWidth: 1.5, borderColor: c.borderStrong, color: c.text, paddingHorizontal: 14, fontSize: 14 }} />
          </View>
          <Pressable onPress={() => setFiltersOpen(true)} style={{ height: 46, paddingHorizontal: 14, borderRadius: 14, flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: getThemeMode() === "light" ? "#E2DFFA" : c.accentSoft, borderWidth: 1, borderColor: chipAccent }}>
            <Text style={{ color: c.text, fontWeight: "700", fontSize: 13 }}>Filters</Text>
            {(filter !== "all" || dateFilter !== "all" || accountFilter !== "all" || fromDate || toDate) ? <View style={{ backgroundColor: c.accent, borderRadius: 10, minWidth: 18, height: 18, alignItems: "center", justifyContent: "center" }}><Text style={{ color: "#fff", fontSize: 10, fontWeight: "800" }}>{Number(filter !== "all") + Number(dateFilter !== "all") + Number(accountFilter !== "all") + Number(!!(fromDate || toDate))}</Text></View> : null}
          </Pressable>
        </View>
        <Text style={{ color: c.faint, fontSize: 11 }}>{filter === "all" ? "All types" : filter[0].toUpperCase() + filter.slice(1)} · {dateFilter === "all" ? (fromDate || toDate ? "Custom dates" : "All time") : dateOptions.find((x) => x.key === dateFilter)?.label} · {accountFilter === "all" ? "All accounts" : data.accounts.find((a) => a.id === accountFilter)?.name}</Text>
        {invalidRange ? <Text style={{ color: c.neg, fontSize: 11 }}>Enter valid dates using YYYY-MM-DD, with the start date before the end date.</Text> : null}

        {groups.length === 0 || invalidRange ? <Empty icon="search-outline" title="No matching transactions" body="Try a different filter or add a transaction to get started."/> : groups.map(([title, items]) => (
          <View key={title} style={{ marginBottom: 4 }}>
            <Text style={{ color: c.muted, fontSize: 12, fontWeight: "700", marginTop: 8, marginBottom: 8 }}>{title}</Text>
            {items.map((t) => {
              const cat = data.categories.find((x) => x.id === t.categoryId);
              const acc = data.accounts.find((a) => a.id === t.accountId);
              const dest = data.accounts.find((a) => a.id === t.toAccountId);
              const isTransfer = t.kind === "transfer";
              const icon = isTransfer ? "swap-horizontal-outline" : cat?.icon ?? "ellipsis-horizontal";
              const color = isTransfer ? c.accent : cat?.color ?? c.muted;
              const titleText = isTransfer ? `${acc?.name ?? "Account"} to ${dest?.name ?? "Account"}` : t.note || cat?.name || "Transaction";
              return <Pressable key={t.id} onPress={() => nav.navigate("AddTransaction", { transactionId: t.id })} onLongPress={() => deleteTxn(t.id)}
                style={{ flexDirection: "row", alignItems: "center", gap: 11, backgroundColor: c.card, borderRadius: 16, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: c.border }}>
                <IconTile name={icon} color={color}/>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ color: c.text, fontSize: 14, fontWeight: "600" }} numberOfLines={1}>{titleText}</Text>
                  <Text style={{ color: c.faint, fontSize: 11, marginTop: 3 }} numberOfLines={1}>{isTransfer ? `From ${acc?.name ?? "Account"} · To ${dest?.name ?? "Account"}` : `${cat?.name ?? "Category"} · ${t.kind === "expense" ? "Paid from" : "Deposited to"} ${acc?.name ?? "Account"}`}{t.receipt ? " · Receipt attached" : ""}</Text>
                </View>
                <Text style={[{ color: t.kind === "income" ? c.pos : t.kind === "expense" ? c.text : c.violet, fontSize: 13, fontWeight: "700" }, num]}>
                  {t.kind === "income" ? "+" : t.kind === "expense" ? "−" : ""}{money(t.amount, acc?.currency || data.currency)}
                </Text>
              </Pressable>;
            })}
          </View>
        ))}
        <Text style={{ color: c.faint, fontSize: 10, textAlign: "center", marginTop: 4 }}>Tap to edit · Press and hold to delete</Text>
      </ScrollView>
      <Modal visible={filtersOpen} transparent animationType="slide" onRequestClose={() => setFiltersOpen(false)}>
        <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(2,10,18,0.64)" }}>
          <Pressable onPress={() => setFiltersOpen(false)} style={{ flex: 1 }}/>
          <View style={{ maxHeight: "82%", backgroundColor: c.bgTop, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20, borderWidth: 1, borderColor: c.border }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
              <Text style={{ color: c.text, fontSize: 20, fontWeight: "800" }}>Filter transactions</Text>
              <Pressable onPress={() => setFiltersOpen(false)}><Text style={{ color: c.muted, fontSize: 24 }}>×</Text></Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <View style={{ gap: 8, marginBottom: 16 }}><Text style={{ color: c.faint, fontSize: 11, fontWeight: "800", letterSpacing: 0.8 }}>TYPE</Text><FilterGrid options={kindOptions} value={filter} onChange={setFilter}/></View>
              <View style={{ gap: 8, marginBottom: 16 }}><Text style={{ color: c.faint, fontSize: 11, fontWeight: "800", letterSpacing: 0.8 }}>DATE</Text><FilterGrid options={dateOptions} value={dateFilter} onChange={(v) => { setDateFilter(v); setFromDate(""); setToDate(""); }}/></View>
              <View style={{ gap: 8, marginBottom: 16 }}><Text style={{ color: c.faint, fontSize: 11, fontWeight: "800", letterSpacing: 0.8 }}>ACCOUNT</Text><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}><Pressable onPress={() => setAccountFilter("all")} style={{ paddingHorizontal: 13, paddingVertical: 9, borderRadius: 14, backgroundColor: accountFilter === "all" ? chipAccent : c.cardAlt, borderWidth: accountFilter === "all" ? 0 : 1, borderColor: c.border }}><Text style={{ color: accountFilter === "all" ? "#FFFFFF" : c.text, fontWeight: "700", fontSize: 12 }}>All accounts</Text></Pressable>{data.accounts.map((a) => { const active = accountFilter === a.id; return <Pressable key={a.id} onPress={() => setAccountFilter(a.id)} style={{ paddingHorizontal: 13, paddingVertical: 9, borderRadius: 14, backgroundColor: active ? chipAccent : c.cardAlt, borderWidth: active ? 0 : 1, borderColor: c.border }}><Text style={{ color: active ? "#FFFFFF" : c.text, fontWeight: "700", fontSize: 12 }}>{a.name}</Text></Pressable>; })}</View></View>
              <Pressable onPress={() => setShowCustomDates((v) => !v)} style={{ paddingVertical: 10, flexDirection: "row", justifyContent: "space-between" }}><Text style={{ color: c.accent, fontWeight: "700" }}>Custom date range</Text><Text style={{ color: c.muted }}>{showCustomDates ? "Hide" : "Choose dates"}</Text></Pressable>
              {showCustomDates ? <View style={{ flexDirection: "row", gap: 8, marginBottom: 16 }}><View style={{ flex: 1 }}><Text style={{ color: c.faint, fontSize: 10, marginBottom: 5 }}>FROM (YYYY-MM-DD)</Text><TextInput value={fromDate} onChangeText={(value) => { setFromDate(value); setDateFilter("all"); }} placeholder="2026-01-01" placeholderTextColor={c.faint} style={{ height: 44, backgroundColor: c.card, borderRadius: 12, borderWidth: 1, borderColor: c.border, color: c.text, paddingHorizontal: 10 }}/></View><View style={{ flex: 1 }}><Text style={{ color: c.faint, fontSize: 10, marginBottom: 5 }}>TO (YYYY-MM-DD)</Text><TextInput value={toDate} onChangeText={(value) => { setToDate(value); setDateFilter("all"); }} placeholder="2026-12-31" placeholderTextColor={c.faint} style={{ height: 44, backgroundColor: c.card, borderRadius: 12, borderWidth: 1, borderColor: c.border, color: c.text, paddingHorizontal: 10 }}/></View></View> : null}
              {invalidRange ? <Text style={{ color: c.neg, fontSize: 12, marginBottom: 12 }}>Enter a valid date range.</Text> : null}
            </ScrollView>
            <View style={{ flexDirection: "row", gap: 10, paddingTop: 12 }}>
              <Pressable onPress={() => { setFilter("all"); setDateFilter("all"); setAccountFilter("all"); setFromDate(""); setToDate(""); setShowCustomDates(false); }} style={{ flex: 1, minHeight: 48, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: c.cardAlt, borderWidth: 1.5, borderColor: c.borderStrong }}><Text style={{ color: c.muted, fontWeight: "700" }}>Clear all</Text></Pressable>
              <Pressable onPress={() => setFiltersOpen(false)} style={{ flex: 1, minHeight: 48, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: chipAccent, borderWidth: 1.5, borderColor: chipAccentBorder }}><Text style={{ color: "#fff", fontWeight: "800" }}>Show {rows.length} {rows.length === 1 ? "result" : "results"}</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  </Screen>;
}
