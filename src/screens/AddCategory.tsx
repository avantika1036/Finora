import React, { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Button, Chip, IconTile, Label, Field, Screen } from "../components/ui";
import { useStore } from "../store";
import { c } from "../theme";

const OPTIONS = ["pricetag-outline", "fast-food-outline", "cafe-outline", "airplane-outline", "gift-outline", "book-outline", "paw-outline", "game-controller-outline", "medical-outline", "home-outline", "car-outline", "shirt-outline", "briefcase-outline", "laptop-outline", "heart-outline", "cash-outline"];
const COLORS = ["#35C59A", "#55A9D6", "#B49AF5", "#D6A34D", "#E08D79", "#6FA7A0", "#E5B3C8", "#8CA0B5"];

export default function AddCategory() {
  const nav = useNavigation<any>();
  const { data, addCategory } = useStore();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<"expense" | "income">("expense");
  const [icon, setIcon] = useState(OPTIONS[0]);
  const [color, setColor] = useState(COLORS[0]);
  const duplicate = data.categories.some((cat) => cat.kind === kind && cat.name.trim().toLowerCase() === name.trim().toLowerCase());
  const save = () => { if (!name.trim() || duplicate) return; addCategory({ name: name.trim(), kind, icon, color }); nav.goBack(); };
  return <Screen><ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
    <Field label="Category name" value={name} onChangeText={setName} placeholder="e.g. Pet care" autoFocus/>
    <Label>Category type</Label><View style={{ flexDirection: "row", marginBottom: 18 }}><Chip label="Expense" active={kind === "expense"} onPress={() => setKind("expense")}/><Chip label="Income" active={kind === "income"} onPress={() => setKind("income")}/></View>
    <Label>Icon</Label><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 20 }}>{OPTIONS.map((item) => <Pressable key={item} onPress={() => setIcon(item)} style={{ borderRadius: 14, borderWidth: 1.5, borderColor: icon === item ? color : c.border, padding: 8 }}><IconTile name={item} color={color} size={36}/></Pressable>)}</View>
    <Label>Colour</Label><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 22 }}>{COLORS.map((item) => <Pressable key={item} onPress={() => setColor(item)} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: item, borderWidth: color === item ? 3 : 0, borderColor: c.text }}/>) }</View>
    {duplicate && <Text style={{ color: c.neg, fontSize: 12, marginBottom: 10 }}>A category with this name already exists.</Text>}
    <Button title="Create category" onPress={save} disabled={!name.trim() || duplicate}/>
  </ScrollView></Screen>;
}
