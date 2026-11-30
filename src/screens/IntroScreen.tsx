import React, { useEffect, useRef } from "react";
import { Animated, Easing, Image, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import type { ThemeMode } from "../theme";

type Props = {
  themeMode: ThemeMode;
  onFinish: () => void;
};

/** A short branded launch animation. It runs once per cold app launch. */
export default function IntroScreen({ themeMode, onFinish }: Props) {
  const dark = themeMode === "dark";
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.78)).current;
  const haloOpacity = useRef(new Animated.Value(0)).current;
  const brandOpacity = useRef(new Animated.Value(0)).current;
  const brandY = useRef(new Animated.Value(12)).current;
  const lineScale = useRef(new Animated.Value(0)).current;
  const taglineOpacity = useRef(new Animated.Value(0)).current;
  const haloScale = useRef(new Animated.Value(0.82)).current;
  const contentOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const animation = Animated.sequence([
      Animated.delay(120),
      Animated.parallel([
        Animated.timing(logoOpacity, { toValue: 1, duration: 620, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.spring(logoScale, { toValue: 1, damping: 15, stiffness: 85, mass: 1, useNativeDriver: true }),
        Animated.parallel([
          Animated.timing(haloOpacity, { toValue: 1, duration: 850, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(haloScale, { toValue: 1, duration: 950, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        ]),
      ]),
      Animated.delay(140),
      Animated.parallel([
        Animated.timing(brandOpacity, { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(brandY, { toValue: 0, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.timing(lineScale, { toValue: 1, duration: 480, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]),
      Animated.timing(taglineOpacity, { toValue: 1, duration: 380, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.delay(650),
      Animated.timing(contentOpacity, { toValue: 0, duration: 280, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]);
    animation.start(({ finished }) => { if (finished) onFinish(); });
    return () => animation.stop();
  }, [brandOpacity, brandY, contentOpacity, haloOpacity, haloScale, lineScale, logoOpacity, logoScale, onFinish, taglineOpacity]);

  const colors = dark
    ? ["#0B2031", "#071522", "#091326"] as const
    : ["#F3F7FD", "#EAF0F8", "#F8FAFE"] as const;
  const textColor = dark ? "#F1F5FA" : "#17263C";
  const mutedColor = dark ? "#9CADC0" : "#64748B";
  const haloColor = dark ? "rgba(94, 91, 232, 0.13)" : "rgba(94, 91, 232, 0.09)";

  return (
    <LinearGradient colors={colors} locations={[0, 0.58, 1]} style={styles.root}>
      <SafeAreaView style={styles.safe}>
        <Animated.View style={[styles.content, { opacity: contentOpacity }]}>
          <View style={styles.markArea}>
            <Animated.View
              pointerEvents="none"
              style={[
                styles.halo,
                { backgroundColor: haloColor, opacity: haloOpacity, transform: [{ scale: haloScale }] },
              ]}
            />
            <Animated.Image
              source={require("../../assets/finora-logo.png")}
              resizeMode="contain"
              fadeDuration={0}
              style={[styles.logo, { opacity: logoOpacity, transform: [{ scale: logoScale }] }]}
            />
          </View>

          <Animated.View style={{ alignItems: "center", opacity: brandOpacity, transform: [{ translateY: brandY }] }}>
            <Text style={[styles.wordmark, { color: textColor }]}>Finora</Text>
            <Animated.View style={{ width: 72, height: 3, borderRadius: 2, overflow: "hidden", transform: [{ scaleX: lineScale }] }}>
              <LinearGradient colors={["#756BFA", "#347FEA", "#36C9A2"]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill}/>
            </Animated.View>
          </Animated.View>

          <Animated.Text style={[styles.tagline, { color: mutedColor, opacity: taglineOpacity }]}>
            Your money, organised.
          </Animated.Text>
        </Animated.View>
        <Text style={[styles.footer, { color: dark ? "rgba(156,173,192,0.52)" : "rgba(100,116,139,0.58)" }]}>PERSONAL FINANCE</Text>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 28 },
  content: { flex: 1, alignItems: "center", justifyContent: "center", paddingBottom: 28 },
  markArea: { width: 246, height: 246, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  halo: { position: "absolute", width: 224, height: 224, borderRadius: 112 },
  logo: { width: 198, height: 198 },
  wordmark: { fontSize: 42, lineHeight: 50, fontWeight: "800", letterSpacing: -1.6 },
  tagline: { fontSize: 15, lineHeight: 22, marginTop: 14, letterSpacing: 0.15 },
  footer: { textAlign: "center", fontSize: 9, fontWeight: "700", letterSpacing: 2.1, paddingBottom: 10 },
});
