import React, { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Notifications from "expo-notifications";
import { Card, Empty, IconTile, Label, Screen } from "../components/ui";
import { useStore } from "../store";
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

/** Lists the local notifications Finora has scheduled on the device. */
export default function NotificationsScreen() {
  const { data } = useStore();
  const [items, setItems] = useState<ScheduledItem[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const scheduled = await Notifications.getAllScheduledNotificationsAsync();
      const mapped = scheduled
        .map((request) => ({
          id: request.identifier,
          title: request.content.title ?? "Finora reminder",
          body: request.content.body ?? "",
          fireAt: triggerTime(request.trigger),
        }))
        .filter((item): item is ScheduledItem => item.fireAt !== null)
        .sort((a, b) => a.fireAt - b.fireAt);
      setItems(mapped);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh, data.recurring]);

  const reminderCount = data.recurring.filter((item) => item.active && item.reminderEnabled).length;

  return <Screen><SafeAreaView style={{ flex: 1 }} edges={["top"]}>
    <ScrollView
      contentContainerStyle={{ padding: 20, paddingBottom: 120, gap: 14 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => { setLoading(true); void refresh(); }} tintColor={c.accent} />}
    >
      <View style={{ marginBottom: 1 }}>
        <Text style={{ color: c.text, fontSize: 28, fontWeight: "700" }}>Notifications</Text>
        <Text style={{ color: c.muted, fontSize: 13, marginTop: 4 }}>{reminderCount} payment {reminderCount === 1 ? "reminder" : "reminders"} active · {items.length} scheduled on this device</Text>
      </View>

      <Card style={{ gap: 6 }}>
        <Label>Upcoming reminders</Label>
        <Text style={{ color: c.muted, fontSize: 12, lineHeight: 18 }}>These are the local notifications Finora has scheduled. Pull down to refresh.</Text>
      </Card>

      {items.length === 0 && !loading ? <Card><Empty icon="notifications-off-outline" title="Nothing scheduled" body="Enable reminders on a recurring payment and Finora will remind you before it's due."/></Card> : items.map((item) => {
        const when = new Date(item.fireAt);
        const isPast = when.getTime() < Date.now();
        return <Card key={item.id} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <IconTile name="notifications-outline" color={isPast ? c.faint : c.accent} size={42}/>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: c.text, fontSize: 14, fontWeight: "700" }} numberOfLines={1}>{item.title}</Text>
            <Text style={{ color: c.muted, fontSize: 12 }} numberOfLines={2}>{item.body}</Text>
            <Text style={{ color: isPast ? c.faint : c.accent, fontSize: 11, fontWeight: "700", marginTop: 2 }}>
              {isPast ? "Was due " : "Fires "}{when.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} · {when.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
            </Text>
          </View>
        </Card>;
      })}
    </ScrollView>
  </SafeAreaView></Screen>;
}
