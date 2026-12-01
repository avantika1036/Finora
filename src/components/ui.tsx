import React from "react";
import { Pressable, StyleSheet, Text, TextInput, TextInputProps, useWindowDimensions, View, ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Defs, LinearGradient as SvgGrad, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { brandGradient, c, getThemeMode, iconForeground, iconTileFill, r } from "../theme";

export const Screen = ({ children }: { children: React.ReactNode }) => {
  const { width, height } = useWindowDimensions();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <LinearGradient colors={[c.bgTop, c.bg]} locations={[0, 0.6]} style={StyleSheet.absoluteFill} />
      <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <RadialGradient id="finoraGlowTeal" gradientUnits="userSpaceOnUse" cx={width * 0.95} cy={height * 0.03} r={width * 1.1}>
            <Stop offset="0" stopColor={c.glowTeal} stopOpacity={c.glowTealOpacity} />
            <Stop offset="0.45" stopColor={c.glowTeal} stopOpacity={c.glowTealOpacity * 0.45} />
            <Stop offset="0.75" stopColor={c.glowTeal} stopOpacity={c.glowTealOpacity * 0.12} />
            <Stop offset="1" stopColor={c.glowTeal} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="finoraGlowIndigo" gradientUnits="userSpaceOnUse" cx={0} cy={height * 0.95} r={width * 0.95}>
            <Stop offset="0" stopColor={c.glowIndigo} stopOpacity={c.glowIndigoOpacity} />
            <Stop offset="0.45" stopColor={c.glowIndigo} stopOpacity={c.glowIndigoOpacity * 0.45} />
            <Stop offset="0.75" stopColor={c.glowIndigo} stopOpacity={c.glowIndigoOpacity * 0.12} />
            <Stop offset="1" stopColor={c.glowIndigo} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={width} height={height} fill="url(#finoraGlowTeal)" />
        <Rect width={width} height={height} fill="url(#finoraGlowIndigo)" />
      </Svg>
      {children}
    </View>
  );
};

/** Glass-inspired surface: translucent slate gradient, fine border and a restrained top sheen. */
export const Card = ({ children, style }: { children: React.ReactNode; style?: ViewStyle }) => (
  <LinearGradient
    colors={[c.glassTop, c.glassBottom]}
    start={{ x: 0, y: 0 }}
    end={{ x: 1, y: 1 }}
    style={[s.card, { borderColor: c.border }, getThemeMode() === "light" ? s.lightCard : undefined, style]}
  >
    <LinearGradient
      pointerEvents="none"
      colors={[c.glassSheenTop, c.glassSheenMid, "rgba(255,255,255,0)"]}
      locations={[0, 0.28, 1]}
      style={StyleSheet.absoluteFill}
    />
    {children}
  </LinearGradient>
);

export const Label = ({ children }: { children: React.ReactNode }) => <Text style={[s.label, { color: c.muted }]}>{children}</Text>;

export const IconTile = ({ name, color, size = 40 }: { name: string; color: string; size?: number }) => (
  <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: iconTileFill(color), alignItems: "center", justifyContent: "center" }}>
    <Ionicons name={name as any} size={size * 0.5} color={iconForeground(color)} />
  </View>
);

export const Button = ({ title, onPress, tone = "primary", disabled }: { title: string; onPress: () => void; tone?: "primary" | "ghost" | "danger"; disabled?: boolean }) => (
  <Pressable
    onPress={onPress}
    disabled={disabled}
    style={({ pressed }) => [
      tone === "primary" ? { borderRadius: r.md, overflow: "hidden" } : s.btn,
      tone === "ghost" && { backgroundColor: c.cardAlt, borderWidth: 1, borderColor: c.borderStrong },
      tone === "danger" && { backgroundColor: getThemeMode() === "light" ? "#F8E2E4" : "rgba(255, 92, 106, 0.18)", borderWidth: 1.2, borderColor: c.neg },
      (pressed || disabled) && { opacity: 0.6 },
    ]}
  >
    {tone === "primary" ? (
      <LinearGradient colors={[...brandGradient]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={[s.btn, { alignItems: "center", justifyContent: "center" }]}>
        <Text style={[s.btnText, { color: "#FFFFFF" }]}>{title}</Text>
      </LinearGradient>
    ) : (
      <Text style={[s.btnText, { color: tone === "danger" ? c.neg : c.text }]}>{title}</Text>
    )}
  </Pressable>
);

export const Field = (p: TextInputProps & { label: string }) => (
  <View style={{ marginBottom: 14 }}>
    <Label>{p.label}</Label>
    <TextInput placeholderTextColor={c.faint} {...p} style={[s.input, { backgroundColor: c.cardAlt, borderColor: c.border, color: c.text }, p.style]} />
  </View>
);

export const Chip = ({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) => (
  <Pressable onPress={onPress} style={[s.chip, { borderColor: active ? c.accent : c.border, backgroundColor: active ? "transparent" : c.cardAlt, overflow: "hidden" }]}>
    {active ? (
      <LinearGradient colors={[...brandGradient]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
    ) : null}
    <Text style={{ color: active ? "#fff" : c.muted, fontSize: 13, fontWeight: "600" }}>{label}</Text>
  </Pressable>
);

export function Sparkline({ values, color, height = 70, width = 320 }: { values: number[]; color: string; height?: number; width?: number }) {
  if (values.length < 2) return <View style={{ height }} />;
  const min = Math.min(...values), max = Math.max(...values);
  const rawSpan = max - min;
  const span = rawSpan || 1;
  const pts = values.map((v, i) => [
    (i / (values.length - 1)) * width,
    rawSpan === 0 ? height / 2 : height - 7 - ((v - min) / span) * (height - 18),
  ]);
  const line = pts.map(([x, y], i) => (i ? `L${x.toFixed(1)} ${y.toFixed(1)}` : `M${x.toFixed(1)} ${y.toFixed(1)}`)).join(" ");
  const gradientId = "finora-sparkline-gradient";
  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      <Defs>
        <SvgGrad id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity={c.chartFillOpacity} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </SvgGrad>
      </Defs>
      <Path d={`${line} L${width} ${height} L0 ${height} Z`} fill={`url(#${gradientId})`} />
      <Path d={line} stroke={color} strokeWidth={2} fill="none" strokeLinejoin="round" />
    </Svg>
  );
}

export const Delta = ({ value, label, fmt }: { value: number; label: string; fmt: (n: number) => string }) => (
  <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
    <Ionicons name={value >= 0 ? "caret-up" : "caret-down"} size={11} color={value >= 0 ? c.pos : c.neg} />
    <Text style={{ color: value >= 0 ? c.pos : c.neg, fontSize: 12, fontWeight: "600" }}>{fmt(Math.abs(value))}</Text>
    <Text style={{ color: c.faint, fontSize: 12 }}>{label}</Text>
  </View>
);

export const Empty = ({ icon, title, body }: { icon: string; title: string; body: string }) => (
  <View style={{ alignItems: "center", paddingVertical: 36, paddingHorizontal: 24 }}>
    <IconTile name={icon} color={c.accent} size={52} />
    <Text style={{ color: c.text, fontSize: 16, fontWeight: "700", marginTop: 14 }}>{title}</Text>
    <Text style={{ color: c.muted, fontSize: 13, textAlign: "center", marginTop: 6, lineHeight: 19 }}>{body}</Text>
  </View>
);

export const s = StyleSheet.create({
  card: {
    borderRadius: r.lg,
    padding: 16,
    borderWidth: 1,
    overflow: "hidden",
  },
  lightCard: {
    shadowColor: "#6F829A",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.075,
    shadowRadius: 9,
    elevation: 1,
  },
  label: { fontSize: 11, fontWeight: "700", letterSpacing: 0.8, textTransform: "uppercase", marginBottom: 6 },
  btn: { minHeight: 52, paddingHorizontal: 16, borderRadius: r.md, alignItems: "center", justifyContent: "center" },
  btnText: { fontSize: 15, fontWeight: "700", textAlign: "center" },
  input: { height: 50, borderRadius: r.md, borderWidth: 1, paddingHorizontal: 14, fontSize: 15 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, borderWidth: 1, marginRight: 8 },
});
