// app/components/UpcomingEvents.tsx
import React, { useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuthApi } from "../hooks/authApi";

type MeetingRaw = string | Record<string, any>;

type EventItem = {
  id: string;
  title: string;
  mode: "Online" | "Offline";
  time: string;
  confidence: string;
  ai_generated?: boolean;
};

interface CalendarMeetings {
  [date: string]: MeetingRaw[];
}

interface PrePlanResponse {
  success: boolean;
  data: {
    calendar_meetings?: CalendarMeetings | MeetingRaw[];
  };
  error_message?: string | null;
}

const DEFAULT_CONFIDENCE = "85%";
const DEFAULT_TIME = "10:00AM";

const pad = (n: number) => String(n).padStart(2, "0");

function candidateDateKeys(d: Date) {
  const yyyy = d.getFullYear();
  const mm = pad(d.getMonth() + 1);
  const dd = pad(d.getDate());
  const M = String(d.getMonth() + 1);
  const D = String(d.getDate());

  return [
    `${dd}-${mm}-${yyyy}`,
    `${D}-${M}-${yyyy}`,
    `${mm}-${dd}-${yyyy}`,
    `${yyyy}-${mm}-${dd}`,
    `${mm}-${dd}`,
    `${dd}-${mm}`,
    `${yyyy}-${M}-${D}`,
    `${M}-${D}-${yyyy}`,
  ];
}

function extractLabel(meeting: MeetingRaw) {
  if (typeof meeting === "string") return meeting;
  if (!meeting || typeof meeting !== "object") return String(meeting);

  if (typeof meeting.customer === "string" && meeting.customer.trim()) return meeting.customer;
  if (typeof meeting.name === "string" && meeting.name.trim()) return meeting.name;
  if (typeof meeting.company === "string" && meeting.company.trim()) return meeting.company;
  if (typeof meeting.title === "string" && meeting.title.trim()) return meeting.title;

  if (meeting.customer && typeof meeting.customer === "object") {
    if (typeof meeting.customer.name === "string" && meeting.customer.name.trim())
      return meeting.customer.name;
    if (typeof meeting.customer.company === "string" && meeting.customer.company.trim())
      return meeting.customer.company;
  }

  if (meeting.ai_generated) {
    const ai = meeting.ai_generated;
    if (typeof ai === "string" && ai.trim()) return ai;
    if (ai?.summary && typeof ai.summary === "string") return ai.summary;
    if (ai?.text && typeof ai.text === "string") return ai.text;
  }

  try {
    const s = JSON.stringify(meeting);
    return s.length > 60 ? s.slice(0, 60) + "…" : s;
  } catch {
    return "[Meeting]";
  }
}

function extractAiFlag(meeting: MeetingRaw) {
  if (typeof meeting === "string") return false;
  if (!meeting || typeof meeting !== "object") return false;
  if (meeting.ai_generated === true) return true;
  if (typeof meeting.ai_generated === "string") {
    return meeting.ai_generated.toLowerCase() === "true";
  }
  return false;
}

function transformMeetings(meetings: MeetingRaw[], dateKey: string): EventItem[] {
  return meetings.map((m, idx) => {
    const label = extractLabel(m) ?? `Meeting ${idx + 1}`;
    const aiFlag = extractAiFlag(m);

    return {
      id: `${dateKey}-${idx}-${String(label).replace(/\s+/g, "_").slice(0, 40)}`,
      title: label,
      mode: idx % 2 === 0 ? "Online" : "Offline",
      time: DEFAULT_TIME,
      confidence: DEFAULT_CONFIDENCE,
      ai_generated: aiFlag,
    };
  });
}

export default function UpcomingEvents() {
  const { get, isLoaded, isSignedIn } = useAuthApi();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) {
      if (isLoaded && !isSignedIn) {
        setLoading(false);
        setError("Authentication required.");
      }
      return;
    }

    let mounted = true;

    const fetchToday = async () => {
      setLoading(true);
      setError(null);

      try {
        const now = new Date();
        const yyyy = now.getFullYear();
        const month = String(now.getMonth() + 1);
        const day = String(now.getDate());

        const path = "calendar/pre-plan";
        const params = { year: String(yyyy), month, day };

        const resp = (await get(path, params)) as PrePlanResponse;

        if (!mounted) return;

        if (!resp || !resp.success || !resp.data) {
          const msg = resp?.error_message ?? "Failed to fetch events.";
          setError(msg);
          setEvents([]);
          setLoading(false);
          return;
        }

        const cm = resp.data.calendar_meetings;

        if (Array.isArray(cm)) {
          if (cm.length === 0) {
            setEvents([]);
            setError("No events for today.");
          } else {
            setEvents(transformMeetings(cm, `${yyyy}-${month}-${day}`));
            setError(null);
          }
          setLoading(false);
          return;
        }

        if (cm && typeof cm === "object") {
          const candidates = candidateDateKeys(now);

          let todaysMeetings: MeetingRaw[] | undefined;

          for (const k of candidates) {
            if (Object.prototype.hasOwnProperty.call(cm, k)) {
              const val = cm[k];
              if (Array.isArray(val) && val.length > 0) {
                todaysMeetings = val;
                break;
              }
            }
          }

          if (!todaysMeetings) {
            const mmdd = `${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
            for (const k of Object.keys(cm)) {
              if (k.includes(mmdd) && Array.isArray(cm[k]) && cm[k].length > 0) {
                todaysMeetings = cm[k];
                break;
              }
            }
          }

          if (!todaysMeetings || todaysMeetings.length === 0) {
            setEvents([]);
            setError("No events for today.");
            setLoading(false);
            return;
          }

          setEvents(transformMeetings(todaysMeetings, candidates[0]));
          setError(null);
          setLoading(false);
          return;
        }

        setEvents([]);
        setError("No events returned by server.");
      } catch (err: any) {
        console.error("Failed to fetch pre-plan:", err);
        setError(err?.message ?? "Network error while loading events.");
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

  const renderContent = () => {
    if (loading) return <Text style={styles.messageText}>Loading events...</Text>;
    if (error) return <Text style={[styles.messageText, styles.errorText]}>{error}</Text>;
    if (!events.length) return <Text style={styles.messageText}>No events for today.</Text>;

    return (
      <FlatList
        data={events}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <EventCard event={item} />}
        scrollEnabled={false}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
      />
    );
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Image source={require("../../assets/images/Open mail.png")} style={styles.headerIcon} resizeMode="contain" />
        <Text style={styles.cardTitle}>Today's plan</Text>
      </View>

      {renderContent()}
    </View>
  );
}

function EventCard({ event }: { event: EventItem }) {
  const safeTitle = event?.title ? String(event.title) : "Untitled";
  const aiFlag = !!event.ai_generated;

  return (
    <View style={styles.eventCard}>
      <View style={styles.eventContent}>
        <Image source={require("../../assets/images/Letter.png")} style={styles.eventIcon} resizeMode="contain" />
        <View style={styles.eventDetails}>
          {/* Title + AI/Manual badge */}
          <View style={styles.titleRow}>
            <Text
              style={styles.eventTitle}
              numberOfLines={2}
              ellipsizeMode="tail"
              accessible
            >
              {safeTitle}
            </Text>

            <View
              style={[
                styles.badge,
                { backgroundColor: aiFlag ? "rgba(37,99,235,0.12)" : "rgba(245,158,11,0.12)" },
              ]}
            >
              <Text
                style={[styles.badgeText, { color: aiFlag ? "#2563eb" : "#b45309" }]}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {aiFlag ? "AI" : "Manual"}
              </Text>
            </View>
          </View>

          <View style={styles.metaRow}>
            <Text style={styles.metaItem} numberOfLines={1} ellipsizeMode="tail">⚙️ {event.mode}</Text>
            <Text style={styles.metaItem} numberOfLines={1} ellipsizeMode="tail">⏳ {event.time}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.bottomRow}>
            <Text style={styles.confidenceText} numberOfLines={1} ellipsizeMode="tail">
              Confidence: {event.confidence}
            </Text>

            <View style={{ flex: 1 }} />

            <TouchableOpacity
              style={styles.joinBtn}
              activeOpacity={0.85}
              onPress={() => Alert.alert("Join", `Joining "${safeTitle}" (placeholder)`)}
            >
              <Text style={styles.joinText} numberOfLines={1} ellipsizeMode="tail">🪙 Join Now</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#f6fbff",
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  headerRow: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  headerIcon: { width: 28, height: 28, marginRight: 10 },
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
    overflow: "hidden", // prevent visual overflow
  },
  eventContent: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  eventIcon: { width: 56, height: 56, marginRight: 12, flexShrink: 0 },
  eventDetails: {
    flex: 1,
    minWidth: 0, // critical to allow child Text to shrink on Android
    overflow: "hidden",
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
    flexShrink: 1,
    // allow multi-line truncation
  },
  badge: {
    marginLeft: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    alignSelf: "flex-start",
    maxWidth: 80,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "700",
  },

  metaRow: { flexDirection: "row", alignItems: "center", marginTop: 4, marginBottom: 8 },
  metaItem: { fontSize: 13, color: "#3d4a5d", marginRight: 12, flexShrink: 1 },

  divider: { height: 1, backgroundColor: "#e6edf6", marginVertical: 6 },

  bottomRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  confidenceText: { fontWeight: "500", color: "#0D47A1", fontSize: 13, flexShrink: 1 },

  joinBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderWidth: 1.5,
    borderColor: "#f0d87a",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    flexShrink: 0, // avoid shrinking the button into illegibility
    marginLeft: 8,
  },
  joinText: { fontWeight: "700", color: "#0D47A1", fontSize: 13 },

  messageText: { textAlign: "center", paddingVertical: 20, color: "#666", fontSize: 14 },
  errorText: { color: "red", fontWeight: "600" },
});
