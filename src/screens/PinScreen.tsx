import React, { useEffect, useRef, useState } from "react";
import { Alert, Pressable, Text, Vibration, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as LocalAuthentication from "expo-local-authentication";
import { SafeAreaView } from "react-native-safe-area-context";
import { Screen } from "../components/ui";
import { PinLockedError, verifyPin } from "../lib/security";
import { useStore } from "../store";
import { c, r } from "../theme";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"];

export default function PinScreen() {
  const { setUnlocked, biometricEnabled } = useStore();
  const [pin, setPinValue] = useState("");
  const [error, setError] = useState("");
  const [biometricBusy, setBiometricBusy] = useState(false);
  const checking = useRef(false);

  useEffect(() => {
    if (pin.length !== 6 || checking.current) return;
    checking.current = true;
    verifyPin(pin).then((valid) => {
      if (valid) setUnlocked(true);
      else {
        Vibration.vibrate(120);
        setError("Incorrect PIN. Try again.");
        setPinValue("");
      }
    }).catch((reason: unknown) => {
      Vibration.vibrate(120);
      setError(reason instanceof PinLockedError ? reason.message : "Could not verify your PIN. Please try again.");
      setPinValue("");
    }).finally(() => { checking.current = false; });
  }, [pin, setUnlocked]);

  const press = (key: string) => {
    if (checking.current) return;
    setError("");
    if (key === "del") setPinValue((value) => value.slice(0, -1));
    else if (key && pin.length < 6) setPinValue((value) => value + key);
  };

  const unlockWithBiometrics = async () => {
    if (biometricBusy) return;
    setBiometricBusy(true);
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Unlock Finora",
        cancelLabel: "Use PIN",
        disableDeviceFallback: true,
        biometricsSecurityLevel: "strong",
      });
      if (result.success) setUnlocked(true);
    } catch {
      Alert.alert("Biometric unlock unavailable", "Use your Finora PIN to unlock the app.");
    } finally {
      setBiometricBusy(false);
    }
  };

  return (
    <Screen>
      <SafeAreaView style={{ flex: 1, paddingHorizontal: 32 }}>
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: c.accentSoft, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="lock-closed" size={24} color={c.accent} />
          </View>
          <Text style={{ color: c.text, fontSize: 24, fontWeight: "700", marginTop: 20 }}>Welcome back</Text>
          <Text style={{ color: c.muted, fontSize: 14, marginTop: 6, textAlign: "center" }}>Enter your six-digit PIN to open Finora.</Text>
          <View style={{ flexDirection: "row", gap: 14, marginTop: 28, height: 14 }}>
            {Array.from({ length: 6 }).map((_, index) => (
              <View key={index} style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: index < pin.length ? c.accent : "transparent", borderWidth: 1.5, borderColor: index < pin.length ? c.accent : c.faint }} />
            ))}
          </View>
          <Text style={{ color: c.neg, fontSize: 13, minHeight: 38, marginTop: 14, textAlign: "center" }}>{error}</Text>
          {biometricEnabled ? (
            <Pressable onPress={unlockWithBiometrics} disabled={biometricBusy} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 14, backgroundColor: c.accentSoft, marginBottom: 8 }}>
              <Ionicons name="finger-print" size={21} color={c.accent}/>
              <Text style={{ color: c.accent, fontWeight: "700" }}>{biometricBusy ? "Verifying…" : "Use device biometrics"}</Text>
            </Pressable>
          ) : null}
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", paddingBottom: 24 }}>
          {KEYS.map((key, index) => (
            <Pressable key={index} onPress={() => press(key)} style={({ pressed }) => ({ width: "30%", height: 64, marginBottom: 12, borderRadius: r.md, alignItems: "center", justifyContent: "center", backgroundColor: key && pressed ? c.cardAlt : "transparent" })}>
              {key === "del" ? <Ionicons name="backspace-outline" size={24} color={c.muted} /> : <Text style={{ color: c.text, fontSize: 26, fontWeight: "500" }}>{key}</Text>}
            </Pressable>
          ))}
        </View>
      </SafeAreaView>
    </Screen>
  );
}
