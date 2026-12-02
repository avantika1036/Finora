import React, { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Button, Chip, Field, Label, Screen } from "../components/ui";
import { useStore } from "../store";
import { AccountType } from "../types";
import { typeMeta } from "./Accounts";
import { c } from "../theme";

const CURRENCIES = ["INR", "USD", "GBP", "EUR", "AED", "CAD", "AUD", "SGD", "JPY"];

export default function AddAccount() {
  const nav = useNavigation<any>();
  const { data, addAccount } = useStore();
  const [name, setName] = useState("");
  const [type, setType] = useState<AccountType>("bank");
  const [opening, setOpening] = useState("");
  const [threshold, setThreshold] = useState("");
  const [currency, setCurrency] = useState(data.currency);
  const openingAmount = opening.trim() ? Number(opening.replace(",", ".")) : 0;
  const validOpening = Number.isFinite(openingAmount) && openingAmount >= 0;
  const thresholdAmount = threshold.trim() ? Number(threshold.replace(",", ".")) : undefined;
  const validThreshold = thresholdAmount === undefined || (Number.isFinite(thresholdAmount) && thresholdAmount > 0);
  const save = () => {
    if (!name.trim() || !validOpening || !validThreshold) return;
    addAccount({ name: name.trim(), type, opening: openingAmount, currency, lowBalanceThreshold: thresholdAmount });
    nav.goBack();
  };
  return <Screen><ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
    <Field label="Account name" value={name} onChangeText={setName} placeholder="e.g. Current account" autoFocus/>
    <Label>Type</Label><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>{(Object.keys(typeMeta) as AccountType[]).map((t) => <Chip key={t} label={typeMeta[t].label.replace(/s$/, "")} active={type === t} onPress={() => setType(t)}/>)}</View>
    <Label>Account currency</Label><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>{CURRENCIES.map((code) => <Chip key={code} label={code} active={currency === code} onPress={() => setCurrency(code)}/>)}</View>
    <Text style={{ color: c.faint, fontSize: 11, lineHeight: 16, marginBottom: 14 }}>Balances are kept in this currency. Finora converts totals into {data.currency} only when you add an exchange rate in Settings.</Text>
    <Field label={type === "debt" ? `Amount owed (${currency})` : `Current balance (${currency})`} value={opening} onChangeText={setOpening} placeholder="0.00" keyboardType="decimal-pad"/>
    <Field label={`Low balance alert (${currency}) — optional`} value={threshold} onChangeText={setThreshold} placeholder="e.g. 5000" keyboardType="decimal-pad"/>
    <Text style={{ color: c.faint, fontSize: 11, lineHeight: 16, marginTop: -8, marginBottom: 14 }}>Get a daily notification if this account's balance drops below this amount.</Text>
    {!validOpening ? <Text style={{ color: c.neg, fontSize: 12, marginBottom: 12 }}>Enter a valid amount that is zero or greater.</Text> : null}
    {!validThreshold ? <Text style={{ color: c.neg, fontSize: 12, marginBottom: 12 }}>Enter a valid alert amount greater than zero, or leave it empty.</Text> : null}
    <Button title="Create account" onPress={save} disabled={!name.trim() || !validOpening || !validThreshold}/>
  </ScrollView></Screen>;
}
