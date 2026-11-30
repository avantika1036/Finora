import React from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { Button, Card, IconTile, Screen } from "../components/ui";
import { useStore } from "../store";
import { c } from "../theme";

export default function Categories() {
  const nav = useNavigation<any>();
  const { data, removeCategory } = useStore();
  const kinds = ["expense", "income"] as const;
  const deleteCategory = (id: string, name: string) => {
    const inUse = data.txns.some((t) => t.categoryId === id) || data.recurring.some((r) => r.categoryId === id) || data.budgets.some((b) => b.categoryId === id);
    Alert.alert(inUse ? "Category is in use" : `Delete ${name}?`, inUse ? "This category is used by a transaction, recurring item or budget. Reassign those items before deleting it." : "This custom category will be removed.", inUse ? [{ text: "OK" }] : [{ text: "Cancel", style: "cancel" }, { text: "Delete", style: "destructive", onPress: () => removeCategory(id) }]);
  };
  return <Screen><SafeAreaView style={{ flex: 1 }} edges={["top"]}><ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120, gap: 14 }}>
    <Text style={{ color: c.text, fontSize: 28, fontWeight: "700" }}>Categories</Text>
    <Text style={{ color: c.muted, fontSize: 13, lineHeight: 19, marginTop: -8 }}>Keep your spending and income organised in a way that makes sense to you.</Text>
    {kinds.map((kind) => <View key={kind}>
      <Text style={{ color: c.muted, fontSize: 12, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 8 }}>{kind === "expense" ? "Expense categories" : "Income categories"}</Text>
      <Card style={{ paddingVertical: 5 }}>
        {data.categories.filter((cat) => cat.kind === kind).map((cat, index) => <View key={cat.id} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderTopWidth: index ? 1 : 0, borderTopColor: c.border }}>
          <IconTile name={cat.icon} color={cat.color} size={36}/><Text style={{ color: c.text, flex: 1, fontSize: 14, fontWeight: "600" }}>{cat.name}</Text>
          {cat.isCustom ? <Pressable onPress={() => deleteCategory(cat.id, cat.name)} style={{ paddingHorizontal: 10, paddingVertical: 7, backgroundColor: c.negSoft, borderRadius: 9 }}><Text style={{ color: c.neg, fontSize: 11, fontWeight: "700" }}>Delete</Text></Pressable> : <Text style={{ color: c.faint, fontSize: 10 }}>Default</Text>}
        </View>)}
      </Card>
    </View>)}
    <Button title="Add custom category" onPress={() => nav.navigate("AddCategory")}/>
  </ScrollView></SafeAreaView></Screen>;
}
