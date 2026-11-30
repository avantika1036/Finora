import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { RecurringItem } from "../types";
import { c } from "../theme";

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
