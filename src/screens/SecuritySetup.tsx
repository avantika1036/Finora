import React, { useEffect, useRef, useState } from "react";
import { Alert, Pressable, Switch, Text, TextInput, Vibration, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as LocalAuthentication from "expo-local-authentication";
import { SafeAreaView } from "react-native-safe-area-context";
import { Screen } from "../components/ui";
import { setPin } from "../lib/security";
import { useStore } from "../store";
import { brandGradient, c, r } from "../theme";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"];

type Step = "profile" | "create" | "confirm" | "biometric";

/** Shown once after the intro for users who have not set an app PIN yet. */
export default function SecuritySetup({ onFinish }: { onFinish: () => void }) {
  const { setPinEnabled, setBiometricEnabled, setDisplayName } = useStore();
  const [step, setStep] = useState<Step>("profile");
  const [name, setName] = useState("");
  const [pin, setPinValue] = useState("");
  const [firstPin, setFirstPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricOn, setBiometricOn] = useState(false);
  const checking = useRef(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const [hardware, enrolled] = await Promise.all([
        LocalAuthentication.hasHardwareAsync().catch(() => false),
        LocalAuthentication.isEnrolledAsync().catch(() => false),
      ]);
      if (active) setBiometricAvailable(hardware && enrolled);
    })();
    return () => { active = false; };
  }, []);

  const press = (key: string) => {
    if (checking.current || busy) return;
    setError("");
    if (key === "del") setPinValue((value) => value.slice(0, -1));
    else if (key && pin.length < 6) setPinValue((value) => value + key);
  };

  useEffect(() => {
    if (step === "profile" || step === "biometric" || pin.length !== 6 || checking.current) return;
    checking.current = true;
    (async () => {
      if (step === "create") {
        try {
          // Validate early by attempting the same rules setPin enforces, without storing yet.
          if (/^(\d)\1{5}$/.test(pin) || pin === "123456" || pin === "654321") throw new Error("Choose a less predictable six-digit PIN.");
          setFirstPin(pin);
          setPinValue("");
          setStep("confirm");
        } catch (reason) {
          Vibration.vibrate(120);
          setError(reason instanceof Error ? reason.message : "Invalid PIN.");
          setPinValue("");
        }
      } else {
        if (pin !== firstPin) {
          Vibration.vibrate(120);
          setError("PINs do not match. Enter your PIN again.");
          setPinValue("");
          setStep("create");
          setFirstPin("");
          return;
        }
        setBusy(true);
        try {
          await setPin(pin);
          setPinEnabled(true);
          setPinValue("");
          if (biometricAvailable) setStep("biometric");
          else onFinish();
        } catch (reason) {
          Vibration.vibrate(120);
          setError(reason instanceof Error ? reason.message : "Could not save your PIN.");
          setPinValue("");
        } finally {
          setBusy(false);
        }
      }
    })().finally(() => { checking.current = false; });
  }, [pin, step, firstPin, biometricAvailable]);

  const toggleBiometric = async (enabled: boolean) => {
    if (!enabled) { setBiometricOn(false); return; }
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Confirm it's you to enable biometric unlock",
        cancelLabel: "Not now",
        disableDeviceFallback: true,
        biometricsSecurityLevel: "strong",
      });
      if (result.success) {
        await setBiometricEnabled(true);
        setBiometricOn(true);
      }
    } catch {
      Alert.alert("Biometrics unavailable", "You can enable biometric unlock later in Settings.");
    }
  };

  const finish = () => onFinish();

  const title = step === "profile" ? "Welcome to Finora" : step === "create" ? "Create your PIN" : step === "confirm" ? "Confirm your PIN" : "Biometric unlock";
  const subtitle = step === "profile"
    ? "Enter your name — it's used for your greeting."
    : step === "create"
    ? "Use a six-digit PIN to lock Finora. You'll enter it each time you open the app."
    : step === "confirm"
      ? "Enter the same PIN again to confirm."
      : "Unlock Finora quickly with your fingerprint or face instead of typing the PIN.";

  return (
    <Screen>
      <SafeAreaView style={{ flex: 1, paddingHorizontal: 32 }}>
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: c.accentSoft, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name={step === "biometric" ? "finger-print" : step === "profile" ? "person-outline" : "lock-closed"} size={24} color={c.accent} />
          </View>
          <Text style={{ color: c.text, fontSize: 24, fontWeight: "700", marginTop: 20 }}>{title}</Text>
          <Text style={{ color: c.muted, fontSize: 14, marginTop: 6, textAlign: "center", lineHeight: 20 }}>{subtitle}</Text>

          {step === "profile" ? <>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g. Aarav"
              placeholderTextColor={c.faint}
              autoCapitalize="words"
              autoCorrect={false}
              maxLength={40}
              returnKeyType="done"
              onSubmitEditing={() => { setDisplayName(name); setStep("create"); }}
              style={{ alignSelf: "stretch", marginTop: 26, height: 52, borderRadius: 16, backgroundColor: c.cardAlt, borderWidth: 1, borderColor: c.border, color: c.text, paddingHorizontal: 16, fontSize: 16 }}
            />
            <Pressable disabled={!name.trim()} onPress={() => { setDisplayName(name); setStep("create"); }} style={{ alignSelf: "stretch", minHeight: 52, borderRadius: r.md, overflow: "hidden", marginTop: 14, opacity: name.trim() ? 1 : 0.5 }}>
              <LinearGradient colors={[...brandGradient]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "700" }}>Continue</Text>
              </LinearGradient>
            </Pressable>
            <Pressable onPress={finish} style={{ paddingVertical: 10, marginTop: 10 }}>
              <Text style={{ color: c.faint, fontSize: 13, fontWeight: "600" }}>Skip setup</Text>
            </Pressable>
          </> : step !== "biometric" ? <>
            <View style={{ flexDirection: "row", gap: 14, marginTop: 28, height: 14 }}>
              {Array.from({ length: 6 }).map((_, index) => (
                <View key={index} style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: index < pin.length ? c.accent : "transparent", borderWidth: 1.5, borderColor: index < pin.length ? c.accent : c.faint }} />
              ))}
            </View>
            <Text style={{ color: c.neg, fontSize: 13, minHeight: 38, marginTop: 14, textAlign: "center" }}>{error}{busy ? "Saving…" : ""}</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", width: "100%", paddingBottom: 24 }}>
              {KEYS.map((key, index) => (
                <Pressable key={index} onPress={() => press(key)} style={({ pressed }) => ({ width: "30%", height: 60, marginBottom: 10, borderRadius: r.md, alignItems: "center", justifyContent: "center", backgroundColor: key && pressed ? c.cardAlt : "transparent" })}>
                  {key === "del" ? <Ionicons name="backspace-outline" size={24} color={c.muted} /> : <Text style={{ color: c.text, fontSize: 26, fontWeight: "500" }}>{key}</Text>}
                </Pressable>
              ))}
            </View>
            <Pressable onPress={finish} style={{ paddingVertical: 10, marginBottom: 16 }}>
              <Text style={{ color: c.faint, fontSize: 13, fontWeight: "600" }}>Maybe later</Text>
            </Pressable>
          </> : <>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", alignSelf: "stretch", marginTop: 30, padding: 16, borderRadius: 16, backgroundColor: c.cardAlt, borderWidth: 1, borderColor: c.border }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Ionicons name="finger-print" size={22} color={c.accent} />
                <Text style={{ color: c.text, fontSize: 14, fontWeight: "700" }}>Use biometrics</Text>
              </View>
              <Switch value={biometricOn} onValueChange={(v) => { void toggleBiometric(v); }} trackColor={{ false: c.border, true: c.accentSoft }} thumbColor={biometricOn ? c.accent : c.faint} />
            </View>
            <Text style={{ color: c.faint, fontSize: 11, textAlign: "center", marginTop: 14, lineHeight: 16 }}>Your PIN still works if biometrics fail or you re-enrol your fingerprint.</Text>
            <View style={{ flex: 1 }} />
            <Pressable onPress={finish} style={{ alignSelf: "stretch", minHeight: 52, borderRadius: r.md, overflow: "hidden", marginBottom: 16 }}>
              <LinearGradient colors={[...brandGradient]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "700" }}>Done</Text>
              </LinearGradient>
            </Pressable>
          </>}
        </View>
      </SafeAreaView>
    </Screen>
  );
}
