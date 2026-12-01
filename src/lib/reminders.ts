import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { Account, Goal, RecurringItem, Txn } from "../types";
import { convertToBase } from "./finance";
import { c } from "../theme";
import { money } from "./format";

const ALERT_LOG_KEY = "@finora_notification_log";
const ALERT_LOG_LIMIT = 50;

export type NotificationLogEntry = { id: string; title: string; body: string; at: number };

/** Appends a fired alert to the on-device history shown in the Notifications screen. */
export async function logNotification(title: string, body: string) {
  try {
    const raw = await AsyncStorage.getItem(ALERT_LOG_KEY);
    const entries: NotificationLogEntry[] = raw ? JSON.parse(raw) : [];
    entries.unshift({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, title, body, at: Date.now() });
    await AsyncStorage.setItem(ALERT_LOG_KEY, JSON.stringify(entries.slice(0, ALERT_LOG_LIMIT)));
  } catch {
    // History logging must never break notifications.
  }
}

export async function getNotificationLog(): Promise<NotificationLogEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(ALERT_LOG_KEY);
    const entries = raw ? JSON.parse(raw) : [];
    return Array.isArray(entries) ? entries : [];
  } catch {
    return [];
  }
}

export const clearNotificationLog = () => AsyncStorage.removeItem(ALERT_LOG_KEY);

const NUDGE_STATE_KEY = "@finora_alert_state";

type AlertState = { lowBalance: Record<string, string>; goalNudge: Record<string, string> };

async function getAlertState(): Promise<AlertState> {
  try {
    const raw = await AsyncStorage.getItem(NUDGE_STATE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return { lowBalance: parsed.lowBalance ?? {}, goalNudge: parsed.goalNudge ?? {} };
  } catch {
    return { lowBalance: {}, goalNudge: {} };
  }
}

async function markAlert(state: AlertState) {
  try {
    await AsyncStorage.setItem(NUDGE_STATE_KEY, JSON.stringify(state));
  } catch { /* ignore */ }
}

const todayKey = () => new Date().toISOString().slice(0, 10);
const weekKey = () => {
  const now = new Date();
  const start = new Date(now);
  start.setDate(now.getDate() - now.getDay());
  return start.toISOString().slice(0, 10);
};

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

async function ensureReminderPermission() {
  // Android 13+ only displays its notification permission prompt after a channel exists.
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("finora-payments", {
      name: "Payment reminders",
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 180, 100, 180],
      lightColor: c.accent,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted || current.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted || requested.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
}

export async function cancelRecurringReminder(recurringId: string) {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const matching = scheduled.filter((request) => request.content.data?.finoraRecurringId === recurringId);
  await Promise.all(matching.map((request) => Notifications.cancelScheduledNotificationAsync(request.identifier)));
}

/** Re-syncs every recurring reminder so schedules survive edits, imports and reinstalls of state. */
export async function syncRecurringReminders(items: RecurringItem[]) {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  const ours = scheduled.filter((request) => typeof request.content.data?.finoraRecurringId === "string");
  await Promise.all(ours.map((request) => Notifications.cancelScheduledNotificationAsync(request.identifier)));
  for (const item of items) {
    if (item.active && item.reminderEnabled) await scheduleRecurringReminder(item);
  }
}

/** Fires an immediate local notification when a monthly budget is exceeded. */
export async function notifyBudgetAlert(categoryName: string, spent: number, limit: number) {
  try {
    const permitted = await ensureReminderPermission();
    if (!permitted) return;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Budget exceeded",
        body: `${categoryName}: ${spent.toFixed(2)} spent of ${limit.toFixed(2)} this month.`,
        sound: false,
        color: c.accent,
      },
      trigger: null,
    });
    await logNotification("Budget exceeded", `${categoryName}: ${spent.toFixed(2)} spent of ${limit.toFixed(2)} this month.`);
  } catch {
    // Notification failures must never break the ledger.
  }
}

/** Schedules one local reminder for the next due date. No payment is ever posted automatically. */
export async function scheduleRecurringReminder(item: RecurringItem) {
  await cancelRecurringReminder(item.id);
  if (!item.active || !item.reminderEnabled) return { scheduled: false, reason: "disabled" as const };
  const permitted = await ensureReminderPermission();
  if (!permitted) return { scheduled: false, reason: "permission" as const };

  const due = new Date(`${item.nextDate}T09:00:00`);
  if (Number.isNaN(due.getTime()) || due.getTime() <= Date.now()) return { scheduled: false, reason: "past" as const };

  await Notifications.scheduleNotificationAsync({
    content: {
      title: item.kind === "income" ? `Income expected: ${item.title}` : `Payment due: ${item.title}`,
      body: `Due today · ${item.amount.toFixed(2)} · Open Finora to review or record it.`,
      data: { finoraRecurringId: item.id },
      sound: false,
      color: c.accent,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: due,
      channelId: "finora-payments",
    },
  });
  return { scheduled: true as const, reason: "scheduled" as const };
}

/** Schedules a weekly spending summary for Sunday evening, refreshed whenever data changes. */
export async function syncWeeklySummary(data: { txns: Txn[]; accounts: Account[]; currency: string; exchangeRates: Record<string, number> }) {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const ours = scheduled.filter((request) => request.content.data?.finoraWeeklySummary === true);
    await Promise.all(ours.map((request) => Notifications.cancelScheduledNotificationAsync(request.identifier)));
    const permitted = await ensureReminderPermission();
    if (!permitted || data.txns.length === 0) return;

    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const accountMap = new Map(data.accounts.map((a) => [a.id, a]));
    const recent = data.txns.filter((t) => new Date(t.date).getTime() >= weekAgo);
    const spent = recent.filter((t) => t.kind === "expense").reduce((sum, t) => sum + convertToBase(t.amount, accountMap.get(t.accountId)?.currency || data.currency, data.currency, data.exchangeRates), 0);
    const earned = recent.filter((t) => t.kind === "income").reduce((sum, t) => sum + convertToBase(t.amount, accountMap.get(t.accountId)?.currency || data.currency, data.currency, data.exchangeRates), 0);
    if (!spent && !earned) return;

    const next = new Date();
    next.setDate(next.getDate() + ((7 - next.getDay()) % 7 || 7));
    next.setHours(18, 0, 0, 0);

    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Your week in Finora",
        body: `Spent ${money(spent, data.currency)} · earned ${money(earned, data.currency)} across ${recent.length} ${recent.length === 1 ? "transaction" : "transactions"}.`,
        data: { finoraWeeklySummary: true },
        sound: false,
        color: c.accent,
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: next, channelId: "finora-payments" },
    });
  } catch {
    // Scheduling must never break the ledger.
  }
}

/** Nudges once per week for savings goals that are behind pace or nearing their target date. */
export async function checkGoalNudges(goals: Goal[], currency: string) {
  try {
    const state = await getAlertState();
    const wk = weekKey();
    const nudged = state.goalNudge[wk] ? new Set(state.goalNudge[wk].split(",")) : new Set<string>();
    const now = Date.now();
    let changed = false;
    for (const goal of goals) {
      if (nudged.has(goal.id) || goal.savedAmount >= goal.targetAmount || !goal.targetDate) continue;
      const target = new Date(`${goal.targetDate}T23:59:59`).getTime();
      if (!Number.isFinite(target) || target <= now) continue;
      const daysLeft = Math.ceil((target - now) / 86400000);
      const pct = Math.round((goal.savedAmount / goal.targetAmount) * 100);
      const behind = daysLeft <= 30 && pct < 80;
      if (!behind) continue;
      nudged.add(goal.id);
      changed = true;
      const body = `${money(goal.targetAmount - goal.savedAmount, currency)} to go · ${daysLeft} ${daysLeft === 1 ? "day" : "days"} left · ${pct}% saved.`;
      await Notifications.scheduleNotificationAsync({
        content: { title: `Goal check-in: ${goal.name}`, body, sound: false, color: c.accent },
        trigger: null,
      });
      await logNotification(`Goal check-in: ${goal.name}`, body);
    }
    if (changed) {
      state.goalNudge = { [wk]: [...nudged].join(",") };
      await markAlert(state);
    }
  } catch {
    // Ignore notification failures.
  }
}

/** Alerts once per day per account when its balance drops below the configured threshold. */
export async function checkLowBalance(accounts: { id: string; name: string; balance: number; currency: string; threshold?: number }[]) {
  try {
    const state = await getAlertState();
    const today = todayKey();
    const alerted = state.lowBalance[today] ? new Set(state.lowBalance[today].split(",")) : new Set<string>();
    let changed = false;
    for (const account of accounts) {
      if (!account.threshold || account.threshold <= 0 || account.balance >= account.threshold || alerted.has(account.id)) continue;
      alerted.add(account.id);
      changed = true;
      const body = `${account.name} is at ${money(account.balance, account.currency)} — below your ${money(account.threshold, account.currency)} alert.`;
      await Notifications.scheduleNotificationAsync({
        content: { title: "Low balance", body, sound: false, color: c.neg },
        trigger: null,
      });
      await logNotification("Low balance", body);
    }
    if (changed) {
      state.lowBalance = { [today]: [...alerted].join(",") };
      await markAlert(state);
    }
  } catch {
    // Ignore notification failures.
  }
}
