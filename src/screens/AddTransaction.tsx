import React, { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation, useRoute } from "@react-navigation/native";
import { Button, Chip, Empty, Field, IconTile, Label, Screen } from "../components/ui";
import { useStore } from "../store";
import { dateKey, isDateKey, money } from "../lib/format";
import { convertBetweenCurrencies } from "../lib/finance";
import { chooseAndStoreReceipt, deleteStoredReceipt, previewStoredReceipt } from "../lib/receipts";
import { ReceiptAttachment, TransactionKind } from "../types";
import { c, num, r } from "../theme";

export default function AddTransaction() {
  const nav = useNavigation<any>();
  const route = useRoute<any>();
  const { data, addTxn, updateTxn, balanceOf, themeMode } = useStore();
  const transactionId = route.params?.transactionId as string | undefined;
  const existing = transactionId ? data.txns.find((t) => t.id === transactionId) : undefined;
  const [kind, setKind] = useState<TransactionKind>(existing?.kind ?? "expense");
  const [amount, setAmount] = useState(existing ? String(existing.amount) : "");
  const [toAmount, setToAmount] = useState(existing?.toAmount ? String(existing.toAmount) : "");
  const [accountId, setAccountId] = useState(existing?.accountId ?? data.accounts[0]?.id ?? "");
  const [toAccountId, setToAccountId] = useState(existing?.toAccountId ?? data.accounts.find((a) => a.id !== accountId)?.id ?? "");
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [date, setDate] = useState(existing ? dateKey(new Date(existing.date)) : dateKey(new Date()));
  const [receipt, setReceipt] = useState<ReceiptAttachment | undefined>(existing?.receipt);
  const [receiptBusy, setReceiptBusy] = useState(false);
  const savedRef = useRef(false);

  useEffect(() => () => {
    // If the editor is dismissed without saving, remove any newly attached encrypted file.
    if (receipt?.uri && receipt.uri !== existing?.receipt?.uri && !savedRef.current) void deleteStoredReceipt(receipt.uri);
  }, [receipt, existing?.receipt?.uri]);

  useEffect(() => {
    if (!existing && !categoryId) {
      const first = data.categories.find((cat) => cat.kind === "expense");
      if (first) setCategoryId(first.id);
    }
  }, [data.categories, categoryId, existing]);

  const value = Number(amount.replace(/,/g, "."));
  const receivedValue = Number(toAmount.replace(/,/g, "."));
  const isTransfer = kind === "transfer";
  const sourceAccount = data.accounts.find((a) => a.id === accountId);
  const destinationAccount = data.accounts.find((a) => a.id === toAccountId);
  const sourceCurrency = sourceAccount?.currency || data.currency;
  const destinationCurrency = destinationAccount?.currency || data.currency;
  const crossCurrency = isTransfer && sourceCurrency !== destinationCurrency;
  const estimatedToAmount = crossCurrency && sourceAccount && destinationAccount
    ? convertBetweenCurrencies(value, sourceCurrency, destinationCurrency, data.currency, data.exchangeRates)
    : value;
  const cats = useMemo(() => data.categories.filter((x) => x.kind === kind), [data.categories, kind]);
  const valid = value > 0 && Number.isFinite(value) && !!accountId && (isTransfer
    ? !!toAccountId && toAccountId !== accountId && (!crossCurrency || (receivedValue > 0 && Number.isFinite(receivedValue)))
    : !!categoryId) && isDateKey(date);

  const chooseKind = (next: TransactionKind) => {
    setKind(next);
    if (next !== "transfer") {
      const first = data.categories.find((cat) => cat.kind === next);
      setCategoryId(first?.id ?? "");
    }
    if (next === "transfer" && (!toAccountId || toAccountId === accountId)) {
      setToAccountId(data.accounts.find((a) => a.id !== accountId)?.id ?? "");
    }
  };

  const selectSource = (id: string) => {
    setAccountId(id);
    if (toAccountId === id) setToAccountId(data.accounts.find((x) => x.id !== id)?.id ?? "");
    setToAmount("");
  };
  const selectDestination = (id: string) => {
    setToAccountId(id);
    const source = data.accounts.find((a) => a.id === accountId);
    const dest = data.accounts.find((a) => a.id === id);
    const estimate = source && dest ? convertBetweenCurrencies(value, source.currency || data.currency, dest.currency || data.currency, data.currency, data.exchangeRates) : null;
    setToAmount(estimate === null ? "" : estimate.toFixed(2));
  };

  const attachReceipt = async () => {
    setReceiptBusy(true);
    try {
      const picked = await chooseAndStoreReceipt();
      if (picked) setReceipt(picked);
    } catch (error) {
      Alert.alert("Could not attach receipt", error instanceof Error ? error.message : "Choose an image or PDF and try again.");
    } finally { setReceiptBusy(false); }
  };

  const openReceipt = async () => {
    if (!receipt) return;
    try { await previewStoredReceipt(receipt); }
    catch (error) { Alert.alert("Could not open receipt", error instanceof Error ? error.message : "The attachment could not be opened."); }
  };

  const save = async () => {
    if (!valid) return;
    const normalizedAmount = Math.round(value * 100) / 100;
    const payload = {
      accountId,
      toAccountId: isTransfer ? toAccountId : undefined,
      toAmount: isTransfer && crossCurrency ? Math.round(receivedValue * 100) / 100 : undefined,
      categoryId: isTransfer ? "transfer" : categoryId,
      kind,
      amount: normalizedAmount,
      note: note.trim(),
      date: new Date(`${date}T12:00:00`).toISOString(),
      receipt: isTransfer ? undefined : receipt,
    };
    if (transactionId) updateTxn(transactionId, payload);
    else addTxn(payload);
    savedRef.current = true;
    nav.goBack();
  };

  if (data.accounts.length === 0) {
    return <Screen><SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}><View style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 24 }}>
      <Empty icon="wallet-outline" title="Create an account first" body="Add an account to record income, expenses and transfers." />
      <Button title="Add account" onPress={() => nav.navigate("AddAccount")} />
    </View></SafeAreaView></Screen>;
  }

  return <Screen><ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
    <View style={{ flexDirection: "row", backgroundColor: c.cardAlt, borderRadius: r.md, padding: 4, marginBottom: 22 }}>
      {(["expense", "income", "transfer"] as TransactionKind[]).map((k) => {
        const selected = kind === k;
        const selectedBackground = k === "expense" ? c.expenseSelectedBg : k === "income" ? c.incomeSelectedBg : c.transferSelectedBg;
        const selectedText = k === "expense" ? c.expenseSelectedText : k === "income" ? c.incomeSelectedText : c.transferSelectedText;
        return <Pressable key={k} onPress={() => chooseKind(k)} style={{ flex: 1, minHeight: 42, borderRadius: 12, alignItems: "center", justifyContent: "center", paddingHorizontal: 4, backgroundColor: selected ? selectedBackground : "transparent", borderWidth: selected ? 1 : 0, borderColor: selected ? (k === "expense" ? c.neg : k === "income" ? c.pos : c.accent) : "transparent" }}>
          <Text style={{ color: selected ? selectedText : c.muted, fontWeight: "700", fontSize: 12 }}>{k === "expense" ? "Expense" : k === "income" ? "Income" : "Transfer"}</Text>
        </Pressable>;
      })}
    </View>

    <Label>Amount ({sourceCurrency})</Label>
    <TextInput value={amount} onChangeText={(v) => { setAmount(v); if (crossCurrency && sourceAccount && destinationAccount) { const parsed = Number(v.replace(/,/g, ".")); const estimate = Number.isFinite(parsed) && parsed > 0 ? convertBetweenCurrencies(parsed, sourceCurrency, destinationCurrency, data.currency, data.exchangeRates) : null; if (estimate !== null && Number.isFinite(estimate)) setToAmount(estimate > 0 ? estimate.toFixed(2) : ""); } }} placeholder="0.00" placeholderTextColor={c.faint} keyboardType="decimal-pad" autoFocus={!transactionId}
      style={[{ color: c.text, fontSize: 46, fontWeight: "700", textAlign: "center", marginBottom: 22, paddingVertical: 4 }, num]} />

    <Label>{isTransfer ? "Transfer from" : kind === "expense" ? "Paid from account" : "Deposit to account"}</Label>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 9, marginBottom: 16 }}>
      {data.accounts.map((a) => <Pressable key={a.id} onPress={() => selectSource(a.id)} style={{ width: "47.5%", minHeight: 76, borderRadius: 15, borderWidth: 1.5, borderColor: accountId === a.id ? c.accent : c.border, backgroundColor: accountId === a.id ? c.accentSoft : c.card, padding: 11, gap: 4 }}>
        <Text numberOfLines={1} style={{ color: c.text, fontWeight: "700", fontSize: 13 }}>{a.name}</Text>
        <Text style={{ color: c.faint, fontSize: 10 }}>{a.type === "debt" ? "Debt account" : a.type === "savings" ? "Savings" : a.type === "cash" ? "Cash" : "Bank account"} · {a.currency || data.currency}</Text>
        <Text style={[{ color: a.type === "debt" ? c.neg : c.pos, fontSize: 11, fontWeight: "700" }, num]}>{money(balanceOf(a), a.currency || data.currency)}</Text>
      </Pressable>)}
    </View>
    {!isTransfer ? <View style={{ backgroundColor: c.tealSoft, borderRadius: r.md, padding: 11, marginBottom: 16 }}><Text style={{ color: c.teal, fontSize: 12, fontWeight: "700" }}>{kind === "expense" ? "This expense will reduce" : "This income will increase"} {sourceAccount?.name ?? "the selected account"}.</Text></View> : null}

    {isTransfer ? <>
      <Label>Transfer to</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 9, marginBottom: 16 }}>
        {data.accounts.filter((a) => a.id !== accountId).map((a) => <Pressable key={a.id} onPress={() => selectDestination(a.id)} style={{ width: "47.5%", minHeight: 76, borderRadius: 15, borderWidth: 1.5, borderColor: toAccountId === a.id ? c.accent : c.border, backgroundColor: toAccountId === a.id ? c.accentSoft : c.card, padding: 11, gap: 4 }}>
          <Text numberOfLines={1} style={{ color: c.text, fontWeight: "700", fontSize: 13 }}>{a.name}</Text><Text style={{ color: c.faint, fontSize: 10 }}>{a.type === "debt" ? "Debt account" : a.type === "savings" ? "Savings" : a.type === "cash" ? "Cash" : "Bank account"} · {a.currency || data.currency}</Text><Text style={[{ color: c.pos, fontSize: 11, fontWeight: "700" }, num]}>{money(balanceOf(a), a.currency || data.currency)}</Text>
        </Pressable>)}
      </View>
      {crossCurrency ? <>
        <Field label={`Amount received (${destinationCurrency})`} value={toAmount} onChangeText={setToAmount} placeholder={estimatedToAmount === null ? "Enter received amount" : estimatedToAmount.toFixed(2)} keyboardType="decimal-pad"/>
        <Text style={{ color: c.faint, fontSize: 11, marginTop: -10, marginBottom: 12 }}>{estimatedToAmount === null ? "Set exchange rates in Settings to see an estimate, or enter the amount credited by your bank." : `Manual rate estimate: ${money(value, sourceCurrency)} ≈ ${money(estimatedToAmount, destinationCurrency)}. Confirm the actual amount credited.`}</Text>
      </> : null}
      <View style={{ backgroundColor: c.accentSoft, borderRadius: r.md, padding: 12, marginBottom: 16 }}><Text style={{ color: c.muted, fontSize: 12, lineHeight: 18 }}>Transfers change account balances but are not counted as income or spending. The source and destination amounts are stored separately when currencies differ.</Text></View>
    </> : <>
      <Label>Category</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 9, marginBottom: 18 }}>
        {cats.map((cat) => <Pressable key={cat.id} onPress={() => setCategoryId(cat.id)} style={{ width: "22.5%", alignItems: "center", paddingVertical: 10, borderRadius: r.md, borderWidth: 1.5, borderColor: categoryId === cat.id ? (themeMode === "light" ? c.pos : cat.color) : c.border, backgroundColor: c.card }}>
          <IconTile name={cat.icon} color={cat.color} size={38}/><Text style={{ color: c.muted, fontSize: 10, marginTop: 6 }} numberOfLines={1}>{cat.name}</Text>
        </Pressable>)}
      </View>
    </>}

    <Field label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} placeholder="2026-11-30" autoCapitalize="none"/>
    <View style={{ flexDirection: "row", marginBottom: 16 }}><Chip label="Today" active={date === dateKey(new Date())} onPress={() => setDate(dateKey(new Date()))}/><Chip label="Yesterday" active={date === dateKey(new Date(Date.now() - 86400000))} onPress={() => setDate(dateKey(new Date(Date.now() - 86400000)))}/></View>
    <Field label="Note (optional)" value={note} onChangeText={setNote} placeholder={isTransfer ? "e.g. Move to savings" : "e.g. Weekly shop"}/>
    {!isTransfer ? <View style={{ gap: 8, marginBottom: 14 }}>
      <Label>Receipt attachment (optional)</Label>
      {receipt ? <View style={{ backgroundColor: c.card, borderColor: c.border, borderWidth: 1, borderRadius: r.md, padding: 12, gap: 8 }}>
        <Text numberOfLines={1} style={{ color: c.text, fontSize: 12, fontWeight: "700" }}>{receipt.name}</Text>
        <View style={{ flexDirection: "row", gap: 8 }}><View style={{ flex: 1 }}><Button title="View receipt" tone="ghost" onPress={() => { void previewStoredReceipt(receipt).catch((e) => Alert.alert("Could not open receipt", e.message)); }}/></View><View style={{ flex: 1 }}><Button title="Remove" tone="danger" onPress={() => setReceipt(undefined)}/></View></View>
      </View> : <Button title={receiptBusy ? "Opening files…" : "Attach image or PDF"} tone="ghost" onPress={() => { void attachReceipt(); }} disabled={receiptBusy}/>}
      <Text style={{ color: c.faint, fontSize: 10 }}>Attachments are encrypted on this device and included in encrypted Finora backups. Maximum 12 MB per receipt.</Text>
    </View> : null}
    {!!date && !isDateKey(date) && <Text style={{ color: c.neg, fontSize: 12, marginBottom: 10 }}>Enter a valid date in YYYY-MM-DD format.</Text>}
    <Button title={transactionId ? "Save changes" : isTransfer ? "Save transfer" : "Save transaction"} onPress={() => { void save(); }} disabled={!valid}/>
  </ScrollView></Screen>;
}
