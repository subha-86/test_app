import React, { useEffect, useState } from "react";
import {
    FlatList,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useAuthApi } from "../hooks/authApi";

/* ---------------- TYPES ---------------- */

type MeetingRaw = Record<string, any>;

type EventItem = {
  id: string;
  title: string;
  mode: string;
  time: string;
  ai_generated: boolean;
};

/* ---------------- HELPERS ---------------- */

const pad = (n: number) => String(n).padStart(2, "0");

function candidateDateKeys(d: Date) {
  const yyyy = d.getFullYear();
  const mm = pad(d.getMonth() + 1);
  const dd = pad(d.getDate());

  return [
    `${dd}-${mm}-${yyyy}`,
    `${yyyy}-${mm}-${dd}`,
    `${dd}-${mm}`,
    `${mm}-${dd}`,
  ];
}

function extractTitle(m: MeetingRaw): string {
  return m?.customer || m?.name || m?.company || "Meeting";
}

function formatTimeRange(plan_time?: string[]): string {
  if (!Array.isArray(plan_time) || plan_time.length < 2) return "—";

  try {
    const start = new Date(plan_time[0]);
    const end = new Date(plan_time[1]);

    const fmt = (d: Date) =>
      d.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });

    return `${fmt(start)} – ${fmt(end)}`;
  } catch {
    return "—";
  }
}

/* ---------------- COMPONENT ---------------- */

export default function UpcomingEvents() {
  const { get, isLoaded, isSignedIn } = useAuthApi();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;

    let mounted = true;

    const fetchToday = async () => {
      setLoading(true);
      setError(null);

      try {
        const now = new Date();

        const params = {
          year: String(now.getFullYear()),
          month: String(now.getMonth() + 1),
          day: String(now.getDate()),
        };

        const resp = await get("calendar/pre-plan", params);

        if (!mounted) return;

        if (!resp?.success || !resp?.data?.calendar_meetings) {
          setEvents([]);
          setError("No events available");
          return;
        }

        const cm = resp.data.calendar_meetings;
        const keys = candidateDateKeys(now);

        let meetings: MeetingRaw[] = [];

        for (const k of keys) {
          if (Array.isArray(cm[k])) {
            meetings = cm[k];
            break;
          }
        }

        if (!meetings.length) {
          setEvents([]);
          setError("No events for today");
          return;
        }

        const mapped: EventItem[] = meetings.map((m, idx) => ({
          id: m.post_plan_id || `${idx}`,
          title: extractTitle(m),
          mode: m.plan_mode || "—",
          time: formatTimeRange(m.plan_time),
          ai_generated: !!m.ai_generated,
        }));

        setEvents(mapped);
      } catch (err: any) {
        setError(err?.message || "Failed to load events");
        setEvents([]);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    fetchToday();

    return () => {
      mounted = false;
    };
  }, [get, isLoaded, isSignedIn]);

  if (loading)
    return <Text style={styles.messageText}>Loading events…</Text>;

  if (error)
    return <Text style={[styles.messageText, styles.errorText]}>{error}</Text>;

  return (
    <View style={styles.card}>
      {/* HEADER */}
      <View style={styles.headerRow}>
        <Text style={styles.cardTitle}>Today’s Plan</Text>
      </View>

      <FlatList
        data={events}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <EventCard event={item} />}
        scrollEnabled={false}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
      />
    </View>
  );
}

/* ---------------- EVENT CARD ---------------- */

function EventCard({ event }: { event: EventItem }) {
  return (
    <View style={styles.eventCard}>
      <View style={styles.eventDetails}>
        <View style={styles.titleRow}>
          <Text style={styles.eventTitle} numberOfLines={2}>
            {event.title}
          </Text>

          <View
            style={[
              styles.badge,
              {
                backgroundColor: event.ai_generated
                  ? "rgba(37,99,235,0.12)"
                  : "rgba(245,158,11,0.12)",
              },
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                { color: event.ai_generated ? "#2563eb" : "#b45309" },
              ]}
            >
              {event.ai_generated ? "AI" : "Manual"}
            </Text>
          </View>
        </View>

        <View style={styles.metaBlock}>
          <Text style={styles.metaItem}> {event.mode}</Text>
          <Text style={styles.metaTime}> {event.time}</Text>
        </View>
      </View>
    </View>
  );
}

/* ---------------- STYLES ---------------- */

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#f6fbff",
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
    elevation: 2,
  },

  headerRow: {
    marginBottom: 10,
  },

  cardTitle: {
    fontWeight: "700",
    fontSize: 18,
    color: "#15314a",
  },

  eventCard: {
    backgroundColor: "#fff",
    borderWidth: 2,
    borderColor: "#e0ecff",
    borderRadius: 16,
    padding: 12,
  },

  eventDetails: {
    flex: 1,
  },

  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  eventTitle: {
    fontWeight: "700",
    fontSize: 16,
    color: "#1a2a44",
    flex: 1,
  },

  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },

  badgeText: {
    fontSize: 12,
    fontWeight: "700",
  },

  metaBlock: {
    marginTop: 6,
  },

  metaItem: {
    fontSize: 13,
    color: "#3d4a5d",
    fontWeight: "500",
  },

  metaTime: {
    marginTop: 4,
    fontSize: 13,
    color: "#3d4a5d",
    lineHeight: 18,
  },

  messageText: {
    textAlign: "center",
    paddingVertical: 20,
    color: "#666",
  },

  errorText: {
    color: "red",
    fontWeight: "600",
  },
});
