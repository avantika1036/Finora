import React, { useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { NavigationBar } from "expo-navigation-bar";
import { Ionicons } from "@expo/vector-icons";
import { DarkTheme, DefaultTheme, NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { StoreProvider, useStore } from "./store";
import PinScreen from "./screens/PinScreen";
import SecuritySetup from "./screens/SecuritySetup";
import IntroScreen from "./screens/IntroScreen";
import VaultRecovery from "./screens/VaultRecovery";
import Dashboard from "./screens/Dashboard";
import Accounts from "./screens/Accounts";
import Activity from "./screens/Activity";
import Plan from "./screens/Plan";
import Settings from "./screens/Settings";
import AddTransaction from "./screens/AddTransaction";
import AddAccount from "./screens/AddAccount";
import Budgets from "./screens/Budgets";
import AddBudget from "./screens/AddBudget";
import Goals from "./screens/Goals";
import AddGoal from "./screens/AddGoal";
import Recurring from "./screens/Recurring";
import AddRecurring from "./screens/AddRecurring";
import Categories from "./screens/Categories";
import AddCategory from "./screens/AddCategory";
import Insights from "./screens/Insights";
import NotificationsScreen from "./screens/Notifications";
import ImportCsv from "./screens/ImportCsv";
import Currencies from "./screens/Currencies";
import { brandGradient, c } from "./theme";

// Keep the native splash visible until the encrypted local store is ready.
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();
const SECURITY_PROMPT_KEY = "@finora_security_prompt_seen";

const icons: Record<string, [string, string, string]> = {
  Home: ["home", "home-outline", "Home"],
  Transactions: ["receipt", "receipt-outline", "Activity"],
  Plan: ["compass", "compass-outline", "Plan"],
  Settings: ["settings", "settings-outline", "Settings"],
};

function FinoraTabBar({ state, navigation }: any) {
  const { themeMode } = useStore(); // Subscribe so tab colours update immediately when appearance changes.
  const insets = useSafeAreaInsets();
  const renderTab = (route: any, index: number) => {
    const focused = state.index === index;
    const meta = icons[route.name];
    return <Pressable key={route.key} onPress={() => navigation.navigate(route.name)} accessibilityRole="button" accessibilityState={{ selected: focused }} style={{ flex: 1, height: 78, alignItems: "center", justifyContent: "center", gap: 4 }}>
      <Ionicons name={(meta[focused ? 0 : 1]) as any} size={23} color={focused ? c.text : c.faint}/>
      <Text numberOfLines={1} style={{ color: focused ? c.text : c.faint, fontSize: 10, fontWeight: focused ? "800" : "600" }}>{meta[2]}</Text>
    </Pressable>;
  };
  return <View style={{ height: 78 + insets.bottom, paddingBottom: insets.bottom, backgroundColor: c.bar, borderTopWidth: 1, borderTopColor: c.border, justifyContent: "center" }}>
    <View style={{ flexDirection: "row", alignItems: "center", height: 78, paddingHorizontal: 4 }}>
      {state.routes.slice(0, 2).map((route: any, index: number) => renderTab(route, index))}
      <View style={{ width: 60, height: 78, alignItems: "center", justifyContent: "center" }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Add transaction" onPress={() => navigation.getParent()?.navigate("AddTransaction")} style={{ width: 52, height: 52, borderRadius: 17, overflow: "hidden", borderWidth: 1, borderColor: "rgba(255,255,255,0.10)", elevation: 3 }}>
          <LinearGradient colors={[...brandGradient]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="add" size={31} color="#FFFFFF"/>
          </LinearGradient>
        </Pressable>
      </View>
      {state.routes.slice(2).map((route: any, offset: number) => renderTab(route, offset + 2))}
    </View>
  </View>;
}

function Tabs() {
  return <Tab.Navigator tabBar={(props) => <FinoraTabBar {...props}/>} screenOptions={{ headerShown: false }}>
    <Tab.Screen name="Home" component={Dashboard}/>
    <Tab.Screen name="Transactions" component={Activity}/>
    <Tab.Screen name="Plan" component={Plan}/>
    <Tab.Screen name="Settings" component={Settings}/>
  </Tab.Navigator>;
}

function Root() {
  const { ready, unlocked, pinEnabled, storageError, themeMode, data } = useStore();
  const [introComplete, setIntroComplete] = useState(false);
  const [securityPromptDone, setSecurityPromptDone] = useState<boolean | null>(null);
  const finishIntro = useCallback(() => setIntroComplete(true), []);

  useEffect(() => {
    if (!ready) return;
    void SplashScreen.hideAsync().catch(() => undefined);
    void AsyncStorage.getItem(SECURITY_PROMPT_KEY)
      .then((value) => setSecurityPromptDone(value === "1" || pinEnabled))
      .catch(() => setSecurityPromptDone(true));
  }, [ready, pinEnabled]);

  const finishSecurityPrompt = useCallback(() => {
    setSecurityPromptDone(true);
    void AsyncStorage.setItem(SECURITY_PROMPT_KEY, "1").catch(() => undefined);
  }, []);

  // Do not reveal a blank frame while the encrypted vault is being opened.
  if (!ready) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  // Show once on each cold launch, then preserve the normal PIN/recovery gates.
  if (!introComplete) return <IntroScreen themeMode={themeMode} onFinish={finishIntro} />;
  if (storageError) return <VaultRecovery />;
  if (pinEnabled && !unlocked) return <PinScreen/>;
  // Avoid flashing the dashboard while the one-time prompt flag loads.
  if (securityPromptDone === null) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  // Offer setup once to users who skipped it — and again for anyone with neither
  // a name nor a PIN (e.g. installs that saw the pre-name version of this screen).
  if (securityPromptDone === false || (!pinEnabled && !data.displayName?.trim())) return <SecuritySetup onFinish={finishSecurityPrompt} />;
  const modal = { headerStyle: { backgroundColor: c.bg }, headerTintColor: c.text, headerShadowVisible: false, presentation: "modal" as const, contentStyle: { backgroundColor: c.bg } };
  return <Stack.Navigator screenOptions={{ headerStyle: { backgroundColor: c.bg }, headerTintColor: c.text, headerShadowVisible: false, contentStyle: { backgroundColor: c.bg } }}>
    <Stack.Screen name="Main" component={Tabs} options={{ headerShown: false }}/>
    <Stack.Screen name="Accounts" component={Accounts} options={{ ...modal, title: "Accounts" }}/>
    <Stack.Screen name="AddTransaction" component={AddTransaction} options={{ ...modal, title: "Transaction" }}/>
    <Stack.Screen name="AddAccount" component={AddAccount} options={{ ...modal, title: "New account" }}/>
    <Stack.Screen name="Budgets" component={Budgets} options={{ ...modal, title: "Budgets" }}/>
    <Stack.Screen name="AddBudget" component={AddBudget} options={{ ...modal, title: "Budget" }}/>
    <Stack.Screen name="Goals" component={Goals} options={{ ...modal, title: "Savings goals" }}/>
    <Stack.Screen name="AddGoal" component={AddGoal} options={{ ...modal, title: "Savings goal" }}/>
    <Stack.Screen name="Recurring" component={Recurring} options={{ ...modal, title: "Recurring payments" }}/>
    <Stack.Screen name="Notifications" component={NotificationsScreen} options={{ ...modal, title: "Notifications" }}/>
    <Stack.Screen name="AddRecurring" component={AddRecurring} options={{ ...modal, title: "Recurring item" }}/>
    <Stack.Screen name="Categories" component={Categories} options={{ ...modal, title: "Categories" }}/>
    <Stack.Screen name="AddCategory" component={AddCategory} options={{ ...modal, title: "Custom category" }}/>
    <Stack.Screen name="Insights" component={Insights} options={{ ...modal, title: "Reports & insights" }}/>{/* Phase 4 */}
    <Stack.Screen name="ImportCsv" component={ImportCsv} options={{ ...modal, title: "Import statement" }}/>
    <Stack.Screen name="Currencies" component={Currencies} options={{ ...modal, title: "Currency & exchange rates" }}/>
  </Stack.Navigator>;
}

function ThemedNavigation() {
  const { themeMode } = useStore();
  const base = themeMode === "dark" ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: c.bg,
      card: c.bg,
      text: c.text,
      border: c.border,
      primary: c.accent,
      notification: c.accent,
    },
  };
  return <>
    <StatusBar style={themeMode === "dark" ? "light" : "dark"}/>
    <NavigationBar style={themeMode === "dark" ? "light" : "dark"}/>
    <NavigationContainer theme={navigationTheme}><Root/></NavigationContainer>
  </>;
}

export default function App() {
  return <SafeAreaProvider><StoreProvider><ThemedNavigation/></StoreProvider></SafeAreaProvider>;
}
