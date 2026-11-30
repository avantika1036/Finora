import React, { useCallback, useEffect, useState } from "react";
import { Alert, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Notifications from "expo-notifications";
import { Card, Empty, IconTile, Label, Screen } from "../components/ui";
import { useStore } from "../store";
import { clearNotificationLog, getNotificationLog, NotificationLogEntry } from "../lib/reminders";
import { c } from "../theme";

type ScheduledItem = {
  id: string;
  title: string;
  body: string;
  fireAt: number;
};

const triggerTime = (trigger: unknown): number | null => {
  const t = trigger as any;
  if (!t) return null;
  if (typeof t.date === "number") return t.date;
  if (t.date instanceof Date) return t.date.getTime();
  if (typeof t.timestamp === "number") return t.timestamp;
  return null;
};

const formatWhen = (time: number) => {
  const when = new Date(time);
  const today = new Date();
  const sameDay = when.toDateString() === today.toDateString();
  return `${sameDay ? "Today" : when.toLocaleDateString("en-IN", { day: "numeric", month: "short" })} · ${when.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}`;
};

/** Lists scheduled reminders plus Finora's own notification history. */
export default function NotificationsScreen() {
  const { data } = useStore();
  const [items, setItems] = useState<ScheduledItem[]>([]);
  const [history, setHistory] = useState<NotificationLogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const [scheduled, log] = await Promise.all([
        Notifications.getAllScheduledNotificationsAsync(),
        getNotificationLog(),
      ]);
      setItems(
        scheduled
          .map((request) => ({
            id: request.identifier,
            title: request.content.title ?? "Finora reminder",
            body: request.content.body ?? "",
            fireAt: triggerTime(request.trigger),
          }))
          .filter((item): item is ScheduledItem => item.fireAt !== null)
          .sort((a, b) => a.fireAt - b.fireAt),
      );
      setHistory(log);
    } catch {
      setItems([]);
      setHistory([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh, data.recurring]);

  const clearHistory = () => Alert.alert(
    "Clear notification history?",
    "This removes Finora's in-app record of past alerts. Notifications already delivered to the system shade are not affected.",
    [
      { text: "Cancel", style: "cancel" },
      { text: "Clear", style: "destructive", onPress: () => { void clearNotificationLog().then(refresh); } },
    ],
  );

  const reminderCount = data.recurring.filter((item) => item.active && item.reminderEnabled).length;

  return <Screen><SafeAreaView style={{ flex: 1 }} edges={["top"]}>
    <ScrollView
      contentContainerStyle={{ padding: 20, paddingBottom: 120, gap: 14 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => { setLoading(true); void refresh(); }} tintColor={c.accent} />}
    >
      <View style={{ marginBottom: 1 }}>
        <Text style={{ color: c.text, fontSize: 28, fontWeight: "700" }}>Notifications</Text>
        <Text style={{ color: c.muted, fontSize: 13, marginTop: 4 }}>{reminderCount} payment {reminderCount === 1 ? "reminder" : "reminders"} active · {items.length} scheduled</Text>
      </View>

      <Card style={{ gap: 6 }}>
        <Label>Upcoming reminders</Label>
        <Text style={{ color: c.muted, fontSize: 12, lineHeight: 18 }}>Local notifications scheduled on this device. Pull down to refresh.</Text>
      </Card>

      {items.length === 0 && !loading ? <Card><Empty icon="notifications-off-outline" title="Nothing scheduled" body="Enable reminders on a recurring payment and Finora will remind you before it's due."/></Card> : items.map((item) => {
        const isPast = item.fireAt < Date.now();
        return <Card key={item.id} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <IconTile name="notifications-outline" color={isPast ? c.faint : c.accent} size={42}/>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: c.text, fontSize: 14, fontWeight: "700" }} numberOfLines={1}>{item.title}</Text>
            <Text style={{ color: c.muted, fontSize: 12 }} numberOfLines={2}>{item.body}</Text>
            <Text style={{ color: isPast ? c.faint : c.accent, fontSize: 11, fontWeight: "700", marginTop: 2 }}>
              {isPast ? "Was due " : "Fires "}{formatWhen(item.fireAt)}
            </Text>
          </View>
        </Card>;
      })}

      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 6 }}>
        <Label>Recent alerts</Label>
        {history.length > 0 ? <Pressable onPress={clearHistory} accessibilityRole="button"><Text style={{ color: c.neg, fontSize: 12, fontWeight: "700" }}>Clear</Text></Pressable> : null}
      </View>
      <Text style={{ color: c.faint, fontSize: 11, marginTop: -8 }}>Alerts Finora has fired, kept on this device only.</Text>

      {history.length === 0 ? <Card><Text style={{ color: c.faint, fontSize: 12, lineHeight: 18 }}>No alerts yet. Budget-overspend notifications will appear here after they fire.</Text></Card> : history.map((entry) => (
        <Card key={entry.id} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <IconTile name="alert-circle-outline" color={c.neg} size={42}/>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: c.text, fontSize: 14, fontWeight: "700" }} numberOfLines={1}>{entry.title}</Text>
            <Text style={{ color: c.muted, fontSize: 12 }} numberOfLines={2}>{entry.body}</Text>
            <Text style={{ color: c.faint, fontSize: 11, fontWeight: "600", marginTop: 2 }}>{formatWhen(entry.at)}</Text>
          </View>
        </Card>
      ))}
    </ScrollView>
  </SafeAreaView></Screen>;
}
