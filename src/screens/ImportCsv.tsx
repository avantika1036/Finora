import React, { useState } from "react";
import { Alert, ScrollView, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import { Button, Card, Chip, Empty, Label, Screen } from "../components/ui";
import { useStore } from "../store";
import { parseBankStatementCsv, CsvImportResult } from "../lib/csvImport";
import { money, day } from "../lib/format";
import { c, num } from "../theme";

export default function ImportCsv() {
  const nav = useNavigation<any>();
  const { data, importTransactions } = useStore();
  const [fileName, setFileName] = useState("");
  const [selectedAccount, setSelectedAccount] = useState(data.accounts[0]?.id ?? "");
  const [preview, setPreview] = useState<CsvImportResult | null>(null);
  const [busy, setBusy] = useState(false);

  const chooseFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: ["text/csv", "text/comma-separated-values", "application/vnd.ms-excel", "*/*"], copyToCacheDirectory: true, multiple: false });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const file = new File(asset.uri);
      const parsed = parseBankStatementCsv(file.textSync(), selectedAccount || data.accounts[0]?.id || "", data.accounts, data.categories);
      setFileName(asset.name || "Bank statement.csv");
      setPreview(parsed);
    } catch (error) {
      Alert.alert("Could not read statement", error instanceof Error ? error.message : "Choose a valid CSV statement and try again.");
    }
  };

  const importNow = () => {
    if (!preview?.rows.length) return;
    setBusy(true);
    try {
      const added = importTransactions(preview.rows);
      const duplicates = preview.rows.length - added;
      Alert.alert("Import complete", `${added} transactions added${duplicates ? ` · ${duplicates} duplicates skipped` : ""}${preview.skipped ? ` · ${preview.skipped} invalid rows skipped` : ""}.`, [{ text: "Done", onPress: () => nav.goBack() }]);
    } catch (error) {
      Alert.alert("Import failed", error instanceof Error ? error.message : "The transactions could not be imported.");
    } finally {
      setBusy(false);
    }
  };

  return <Screen><ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48, gap: 14 }} keyboardShouldPersistTaps="handled">
    <View style={{ gap: 5 }}>
      <Text style={{ color: c.text, fontSize: 27, fontWeight: "800" }}>Import bank statement</Text>
      <Text style={{ color: c.muted, fontSize: 13, lineHeight: 19 }}>Bring transactions into Finora from a CSV exported by your bank. The file is read on this device and is not uploaded.</Text>
    </View>
    {data.accounts.length === 0 ? <Card><Empty icon="wallet-outline" title="Add an account first" body="Choose the account where imported entries should be recorded."/><Button title="Add account" onPress={() => nav.navigate("AddAccount")}/></Card> : <>
      <Card style={{ gap: 10 }}>
        <Label>Default account for imported rows</Label>
        <Text style={{ color: c.faint, fontSize: 11 }}>If the CSV has an account column matching one of your Finora accounts, that account is used. Otherwise, rows are assigned here.</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{data.accounts.map((account) => <Chip key={account.id} label={`${account.name} · ${account.currency || data.currency}`} active={selectedAccount === account.id} onPress={() => { setSelectedAccount(account.id); setPreview(null); }}/>)}</View>
        <Button title="Choose CSV file" onPress={() => { void chooseFile(); }}/>
        {fileName ? <Text style={{ color: c.teal, fontSize: 12, fontWeight: "700" }}>Selected: {fileName}</Text> : null}
      </Card>
      <Card style={{ gap: 10 }}>
        <Text style={{ color: c.text, fontSize: 16, fontWeight: "800" }}>Supported statement format</Text>
        <Text style={{ color: c.muted, fontSize: 12, lineHeight: 18 }}>Include a Date column and either an Amount column (negative for expenses, positive for income) or separate Debit and Credit columns. Optional columns: Description, Type, Category and Account. Dates such as YYYY-MM-DD and DD/MM/YYYY are supported; ambiguous numeric dates are interpreted day-first.</Text>
      </Card>
      {preview ? <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}><Text style={{ color: c.text, fontSize: 16, fontWeight: "800" }}>Preview</Text><Text style={{ color: c.pos, fontSize: 12, fontWeight: "700" }}>{preview.rows.length} found</Text></View>
        {preview.rows.slice(0, 6).map((row, index) => {
          const account = data.accounts.find((a) => a.id === row.accountId);
          const category = data.categories.find((a) => a.id === row.categoryId);
          return <View key={`${row.date}-${index}`} style={{ flexDirection: "row", alignItems: "center", gap: 9, borderTopWidth: index ? 1 : 0, borderTopColor: c.border, paddingTop: index ? 9 : 0 }}>
            <View style={{ flex: 1, gap: 2 }}><Text numberOfLines={1} style={{ color: c.text, fontSize: 12, fontWeight: "700" }}>{row.note}</Text><Text style={{ color: c.faint, fontSize: 10 }}>{day(row.date)} · {category?.name ?? "Other"} · {account?.name ?? "Account"}</Text></View>
            <Text style={[{ color: row.kind === "income" ? c.pos : c.neg, fontSize: 12, fontWeight: "800" }, num]}>{row.kind === "income" ? "+" : "−"}{money(row.amount, account?.currency || data.currency)}</Text>
          </View>;
        })}
        {preview.rows.length > 6 ? <Text style={{ color: c.faint, fontSize: 11 }}>And {preview.rows.length - 6} more rows…</Text> : null}
        {preview.skipped > 0 ? <Text style={{ color: c.amber, fontSize: 11 }}>{preview.skipped} rows skipped because they did not contain a valid date and amount.</Text> : null}
        {preview.warnings.map((warning) => <Text key={warning} style={{ color: c.amber, fontSize: 11 }}>{warning}</Text>)}
        <Button title={busy ? "Importing…" : `Import ${preview.rows.length} transactions`} onPress={importNow} disabled={busy || !preview.rows.length}/>
      </Card> : null}
      <Text style={{ color: c.faint, fontSize: 11, lineHeight: 16 }}>Imported entries are added to your existing ledger. Finora checks for exact duplicates by account, date, type, amount and description before saving.</Text>
    </>}
  </ScrollView></Screen>;
}
