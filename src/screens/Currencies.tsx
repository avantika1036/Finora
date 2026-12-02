import React, { useEffect, useMemo, useState } from "react";
import { Alert, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Card, Chip, Label, Screen } from "../components/ui";
import { useStore } from "../store";
import { c, r } from "../theme";

const CURRENCIES = [
  { code: "INR", name: "Indian rupee" },
  { code: "USD", name: "US dollar" },
  { code: "GBP", name: "British pound" },
  { code: "EUR", name: "Euro" },
  { code: "AED", name: "UAE dirham" },
  { code: "CAD", name: "Canadian dollar" },
  { code: "AUD", name: "Australian dollar" },
  { code: "SGD", name: "Singapore dollar" },
  { code: "JPY", name: "Japanese yen" },
];

const validRate = (value: number) => Number.isFinite(value) && value > 0;

export default function Currencies() {
  const { data, setCurrency, setExchangeRate, refreshRates } = useStore();
  const [refreshing, setRefreshing] = useState(false);
  const usedCurrencies = useMemo(
    () => [...new Set(data.accounts.map((account) => account.currency || data.currency))].filter((code) => code !== data.currency).sort(),
    [data.accounts, data.currency],
  );
  const [rateDrafts, setRateDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    setRateDrafts(Object.fromEntries(
      usedCurrencies.map((code) => [code, data.exchangeRates[code] > 0 ? String(Number(data.exchangeRates[code].toPrecision(7))) : ""]),
    ));
  }, [data.currency, data.exchangeRates, usedCurrencies]);

  const chooseCurrency = (currency: string) => {
    if (currency === data.currency) return;
    Alert.alert(
      "Change reporting currency?",
      `Finora will keep every account and transaction in its original currency. Consolidated balances and reports will use ${currency}. You may need to review exchange rates after changing it.`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Change currency", onPress: () => setCurrency(currency) },
      ],
    );
  };

  const saveRates = () => {
    const next: Record<string, number> = {};
    for (const code of usedCurrencies) {
      const raw = (rateDrafts[code] ?? "").trim();
      if (!raw) {
        next[code] = 0;
        continue;
      }
      const value = Number(raw.replace(/,/g, "."));
      if (!validRate(value)) {
        Alert.alert("Check the exchange rate", `Enter a number greater than zero for 1 ${code} in ${data.currency}.`);
        return;
      }
      next[code] = value;
    }
    Object.entries(next).forEach(([code, value]) => setExchangeRate(code, value));
    Alert.alert("Exchange rates saved", "Finora will use these manual rates for consolidated balances and reports.");
  };

  const missing = usedCurrencies.filter((code) => !validRate(data.exchangeRates[code]));

  const refresh = async () => {
    setRefreshing(true);
    const ok = await refreshRates();
    setRefreshing(false);
    if (!ok) Alert.alert("Could not refresh rates", "Check your internet connection and try again. Your existing rates are unchanged.");
  };

  return <Screen>
    <SafeAreaView style={{ flex: 1 }} edges={["top"]}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48, gap: 14 }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 4, marginBottom: 2 }}>
          <Text style={{ color: c.muted, fontSize: 13, lineHeight: 20 }}>Choose the currency for your totals, then set how accounts in other currencies convert into it.</Text>
        </View>

        <Card style={{ gap: 12 }}>
          <View style={{ gap: 4 }}>
            <Label>Reporting currency</Label>
            <Text style={{ color: c.text, fontSize: 23, fontWeight: "800" }}>{data.currency}</Text>
            <Text style={{ color: c.faint, fontSize: 11 }}>Used for net worth, budgets and reports.</Text>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {CURRENCIES.map((item) => <Chip key={item.code} label={item.code} active={data.currency === item.code} onPress={() => chooseCurrency(item.code)} />)}
          </View>
          <Text style={{ color: c.muted, fontSize: 12, lineHeight: 18 }}>Changing this does not alter the currency stored in any account or transaction.</Text>
        </Card>

        <Card style={{ gap: 12 }}>
          <View style={{ gap: 4 }}>
            <Label>Exchange rates</Label>
            <Text style={{ color: c.muted, fontSize: 12, lineHeight: 18 }}>Enter how much one unit of each account currency is worth in {data.currency}. Rates refresh automatically once a day when online — you can also refresh manually or override any rate below.</Text>
            {data.ratesUpdatedAt ? <Text style={{ color: c.faint, fontSize: 11 }}>Last auto-refresh: {new Date(data.ratesUpdatedAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</Text> : null}
          </View>
          <Button title={refreshing ? "Refreshing…" : "Refresh rates now"} tone="ghost" onPress={() => { void refresh(); }}/>

          {usedCurrencies.length === 0 ? (
            <View style={{ backgroundColor: c.cardAlt, borderRadius: r.md, borderWidth: 1, borderColor: c.border, padding: 14, gap: 5 }}>
              <Text style={{ color: c.text, fontSize: 14, fontWeight: "700" }}>No exchange rates needed yet</Text>
              <Text style={{ color: c.muted, fontSize: 12, lineHeight: 18 }}>All your accounts currently use {data.currency}. Add an account in another currency and its rate will appear here.</Text>
            </View>
          ) : (
            <>
              {usedCurrencies.map((code) => {
                const isMissing = !validRate(data.exchangeRates[code]);
                return <View key={code} style={{ gap: 7, paddingVertical: 3 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <Text style={{ color: c.text, fontSize: 14, fontWeight: "700" }}>{code} <Text style={{ color: c.muted, fontWeight: "500" }}>→ {data.currency}</Text></Text>
                    {isMissing ? <Text style={{ color: c.amber, fontSize: 10, fontWeight: "700" }}>RATE NEEDED</Text> : <Text style={{ color: c.pos, fontSize: 10, fontWeight: "700" }}>RATE SET</Text>}
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Text numberOfLines={1} style={{ color: c.muted, fontSize: 12, width: 62 }}>1 {code} =</Text>
                    <TextInput
                      value={rateDrafts[code] ?? ""}
                      onChangeText={(value) => setRateDrafts((current) => ({ ...current, [code]: value.replace(/[^0-9.,]/g, "") }))}
                      placeholder="Enter rate"
                      placeholderTextColor={c.faint}
                      keyboardType="decimal-pad"
                      style={{ flex: 1, minWidth: 0, height: 48, borderRadius: r.md, backgroundColor: c.cardAlt, borderWidth: 1, borderColor: isMissing ? "rgba(251,191,36,0.42)" : c.border, color: c.text, paddingHorizontal: 12, fontSize: 14 }}
                    />
                    <Text numberOfLines={1} style={{ color: c.text, fontWeight: "700", fontSize: 12, width: 38, textAlign: "right" }}>{data.currency}</Text>
                  </View>
                </View>;
              })}
              {missing.length > 0 ? <Text style={{ color: c.amber, fontSize: 11, lineHeight: 16 }}>Missing rates: {missing.join(", ")}. Accounts in these currencies are excluded from converted totals until a rate is entered.</Text> : null}
              <Button title="Save exchange rates" onPress={saveRates}/>
            </>
          )}
        </Card>
      </ScrollView>
    </SafeAreaView>
  </Screen>;
}
