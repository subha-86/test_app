// app/(tabs)/prePlanCalander.tsx
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuthApi } from "../hooks/authApi";

const LOGO = require("../../assets/images/logo.png");
const ICON_MAIL = require("../../assets/images/Letter.png");

type MeetingRaw = string | Record<string, any>;

// ---------- helpers ----------
const pad = (n: number) => String(n).padStart(2, "0");
const dayNamesShort = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const monthNames = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];

function formatDateDDMMYYYY(d: Date) {
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

// Try the date formats we have seen from the API
function candidateDateKeys(d: Date) {
  const yyyy = d.getFullYear();
  const mm = pad(d.getMonth() + 1);
  const dd = pad(d.getDate());
  const M = String(d.getMonth() + 1);
  const D = String(d.getDate());
  return [
    `${dd}-${mm}-${yyyy}`,    // 15-10-2025
    `${D}-${M}-${yyyy}`,      // 15-10-2025 (no padding)
    `${mm}-${dd}-${yyyy}`,    // 10-15-2025
    `${yyyy}-${mm}-${dd}`,    // 2025-10-15
    `${mm}-${dd}`,            // 10-15
    `${dd}-${mm}`,            // 15-10
    `${yyyy}-${M}-${D}`,      // 2025-10-15 (no padding)
    `${M}-${D}-${yyyy}`,      // 10-15-2025 (no padding)
  ];
}

// Build a 7-day window starting from yesterday
function buildSevenDayWindow(base: Date) {
  const arr: Date[] = [];
  const start = new Date(base);
  start.setDate(start.getDate() - 1);
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    arr.push(d);
  }
  return arr;
}

/** Extract a readable label from meeting item */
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

  // fallback to short JSON
  try {
    const s = JSON.stringify(meeting);
    return s.length > 60 ? s.slice(0, 60) + "…" : s;
  } catch {
    return "[Meeting]";
  }
}

/** Extract boolean ai flag */
function extractAiFlag(meeting: MeetingRaw) {
  if (typeof meeting === "string") return false;
  if (!meeting || typeof meeting !== "object") return false;
  if (meeting.ai_generated === true) return true;
  if (typeof meeting.ai_generated === "string") {
    return meeting.ai_generated.toLowerCase() === "true";
  }
  return false;
}

/**
 * Parse plan_time strings to a sortable numeric start time (minutes since midnight) and a display string.
 * Very tolerant: returns minutes|null and a display string.
 */
function parsePlanTime(plan_time?: string): { minutes: number | null; display: string } {
  if (!plan_time || typeof plan_time !== "string") return { minutes: null, display: "—" };
  const raw = plan_time.trim();
  const normalized = raw.replace(/\./g, "").replace(/\s+/g, " ").trim();

  // match "11-12 AM" or "10:15-11:30 AM"
  const rangeRe = /^(\d{1,2})(?::(\d{2}))?\s*[-–]\s*(\d{1,2})(?::(\d{2}))?\s*(AM|PM|am|pm)?$/i;
  const singleRe = /^(\d{1,2})(?::(\d{2}))?\s*(AM|PM|am|pm)?$/i;
  let m;
  if ((m = normalized.match(rangeRe))) {
    const sh = Number(m[1]);
    const sm = m[2] ? Number(m[2]) : 0;
    const marker = m[5] ? String(m[5]).toUpperCase() : null;
    const minutes = convertToMinutes(sh, sm, marker);
    return { minutes, display: formatDisplay(sh, sm, marker) ?? normalized };
  }
  if ((m = normalized.match(singleRe))) {
    const sh = Number(m[1]);
    const sm = m[2] ? Number(m[2]) : 0;
    const marker = m[3] ? String(m[3]).toUpperCase() : null;
    const minutes = convertToMinutes(sh, sm, marker);
    return { minutes, display: formatDisplay(sh, sm, marker) ?? normalized };
  }

  const loose = normalized.match(/(\d{1,2})(?::(\d{2}))?.*(AM|PM|am|pm)?/i);
  if (loose) {
    const sh = Number(loose[1]);
    const sm = loose[2] ? Number(loose[2]) : 0;
    const marker = loose[3] ? String(loose[3]).toUpperCase() : null;
    const minutes = convertToMinutes(sh, sm, marker);
    return { minutes, display: formatDisplay(sh, sm, marker) ?? normalized };
  }

  return { minutes: null, display: raw };
}
function convertToMinutes(hour: number, minute: number, marker?: string | null): number | null {
  if (!Number.isFinite(hour) || hour < 0 || hour > 23 || !Number.isFinite(minute) || minute < 0 || minute > 59)
    return null;
  if (marker) {
    const m = marker.toUpperCase();
    let h = hour % 12;
    if (m === "PM") h += 12;
    return h * 60 + minute;
  }
  if (hour === 12) return 12 * 60 + minute;
  if (hour >= 7 && hour <= 11) return hour * 60 + minute;
  if (hour >= 1 && hour <= 6) return (hour + 12) * 60 + minute;
  return null;
}
function formatDisplay(hour: number, minute: number, marker?: string | null): string | null {
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return null;
  if (marker) {
    const m = marker.toUpperCase();
    let h12 = hour % 12;
    if (h12 === 0) h12 = 12;
    return `${h12}:${pad(minute)} ${m}`;
  }
  const assumed = convertToMinutes(hour, minute, null);
  if (assumed === null) return null;
  const h24 = Math.floor(assumed / 60);
  const m = assumed % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  let h12 = h24 % 12;
  if (h12 === 0) h12 = 12;
  return `${h12}:${pad(m)} ${suffix}`;
}

export default function PrePlanCalander() {
  const { get, isLoaded, isSignedIn } = useAuthApi();
  const router = useRouter();

  const today = useMemo(() => new Date(), []);
  const sevenDays = useMemo(() => buildSevenDayWindow(today), [today]);

  const [selectedDate, setSelectedDate] = useState<Date>(today);
  const [todaysMeetings, setTodaysMeetings] = useState<MeetingRaw[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const navigateToAddPlan = () => {
    router.push({
      pathname: "/add-plan-screen",
      params: { date: formatDateDDMMYYYY(selectedDate) },
    });
  };

  const fetchForDate = useCallback(
    async (d: Date) => {
      if (!isLoaded) return;
      if (!isSignedIn) {
        setTodaysMeetings([]);
        setError("Sign in required to load calendar.");
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const year = String(d.getFullYear());
        const month = String(d.getMonth() + 1);
        const day = String(d.getDate());
        const resp = await get("calendar/pre-plan", { year, month, day });

        if (!resp?.success) {
          const msg = resp?.error_message ?? "Server returned error while fetching calendar.";
          setTodaysMeetings([]);
          setError(msg);
          return;
        }

        const cmAny = resp?.data?.calendar_meetings ?? resp?.data ?? {};
        const cm = typeof cmAny === "object" && cmAny ? cmAny : {};

        const keys = candidateDateKeys(d);
        let found: MeetingRaw[] = [];

        for (const k of keys) {
          if (Array.isArray(cm[k])) {
            found = cm[k];
            break;
          }
        }

        if (!found.length) {
          const ddmmyyyy = `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
          const ddmm = `${pad(d.getDate())}-${pad(d.getMonth() + 1)}`;
          const mmdd = `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

          const availableKeys = Object.keys(cm || {});
          if (availableKeys.includes(ddmmyyyy) && Array.isArray(cm[ddmmyyyy])) {
            found = cm[ddmmyyyy];
          } else if (availableKeys.includes(ddmm) && Array.isArray(cm[ddmm])) {
            found = cm[ddmm];
          } else if (availableKeys.includes(mmdd) && Array.isArray(cm[mmdd])) {
            found = cm[mmdd];
          } else {
            for (const k of availableKeys) {
              if (!k) continue;
              const simple = String(k).trim();
              if (
                simple === ddmmyyyy ||
                simple.endsWith(ddmmyyyy) ||
                simple.includes(ddmmyyyy) ||
                simple.endsWith(ddmm) ||
                simple.includes(ddmm) ||
                simple.endsWith(mmdd) ||
                simple.includes(mmdd)
              ) {
                if (Array.isArray(cm[k])) {
                  found = cm[k];
                  break;
                }
              }
            }
          }
        }

        if (!Array.isArray(found)) found = [];

        // Sort by plan_time start (parsed)
        try {
          found.sort((a: any, b: any) => {
            const pa = parsePlanTime(a?.plan_time);
            const pb = parsePlanTime(b?.plan_time);
            const ma = pa.minutes;
            const mb = pb.minutes;
            if (ma === null && mb === null) return 0;
            if (ma === null) return 1;
            if (mb === null) return -1;
            return ma - mb;
          });
        } catch {
          // ignore
        }

        setTodaysMeetings(found || []);
      } catch (err: any) {
        console.error("Pre-plan fetch error:", err);
        const message =
          (err?.response?.data?.error_message) ||
          err?.message ||
          "Network error: could not reach calendar API.";
        setTodaysMeetings([]);
        setError(message);
      } finally {
        setLoading(false);
      }
    },
    [get, isLoaded, isSignedIn]
  );

  useEffect(() => {
    if (!isLoaded) return;
    fetchForDate(selectedDate);
  }, [isLoaded, isSignedIn, selectedDate, fetchForDate]);

  // Meeting card — deterministic time/plan generator for display
  const MeetingCard = ({ meeting, idx }: { meeting: MeetingRaw; idx: number }) => {
    const label = extractLabel(meeting);

    // derived display time from meeting.plan_time
    const parsed = parsePlanTime(typeof meeting === "object" && meeting?.plan_time ? String(meeting.plan_time) : undefined);
    const rawPlanTime = parsed.display || (idx % 3 === 0 ? "8:00 AM" : idx % 3 === 1 ? "11:00 AM" : "4:00 PM");

    const planMode = typeof meeting === "object" && (meeting as any).plan_mode ? String((meeting as any).plan_mode) : (idx % 3 === 0 ? "Direct Meet" : idx % 3 === 1 ? "Phone" : "Business Meet");
    const isAI = extractAiFlag(meeting);
    const callstatus = (meeting && typeof meeting === "object" && (meeting as any).callstatus) || "";
    const isMet = typeof callstatus === "string" && callstatus.trim().toLowerCase() === "met";

    // local expand state per card
    const [expanded, setExpanded] = useState<boolean>(false);

    // Navigation: send pre-plan id and other fields to post-sales-entry-screen
    const goToPostCall = () => {
      try {
        const meetingObj = (typeof meeting === "object" && meeting) ? meeting : { raw: meeting };
        const postPlanId = (meetingObj as any).post_plan_id ?? "";
        const customerId = (meetingObj as any).customer_id ?? "";
        const notes = (meetingObj as any).notes ?? "";
        const callstatusVal = (meetingObj as any).callstatus ?? "";

        // Encode the full meeting object as a single param (safe)
        const encodedMeeting = encodeURIComponent(JSON.stringify(meetingObj));

        router.push({
          pathname: "/post-sales-entry-screen",
          params: {
            customer: label,
            date: formatDateDDMMYYYY(selectedDate),
            plan_mode: planMode,
            plan_time: rawPlanTime,
            callstatus: callstatusVal,
            post_plan_id: postPlanId,
            customer_id: customerId,
            notes: notes,
            meeting: encodedMeeting,
          },
        });
      } catch (err) {
        console.warn("Failed to navigate to post-call screen with meeting data:", err);
        router.push({
          pathname: "/post-sales-entry-screen",
          params: {
            customer: label,
            date: formatDateDDMMYYYY(selectedDate),
            plan_mode: planMode,
          },
        });
      }
    };

    const renderDetails = () => {
      if (typeof meeting === "string") {
        return <Text style={styles.detailText}>Raw: {meeting}</Text>;
      }
      const parts: JSX.Element[] = [];
      if ((meeting as any).customer) {
        parts.push(
          <Text key="cust" style={styles.detailText}>
            Customer: {typeof (meeting as any).customer === "string" ? (meeting as any).customer : JSON.stringify((meeting as any).customer)}
          </Text>
        );
      }
      if ((meeting as any).callstatus) {
        parts.push(
          <Text key="status" style={styles.detailText}>
            Status: {String((meeting as any).callstatus)}
          </Text>
        );
      }
      if ((meeting as any).plan_time) {
        parts.push(
          <Text key="ptime" style={styles.detailText}>
            Planned: {String((meeting as any).plan_time)}
          </Text>
        );
      }
      if ((meeting as any).notes && typeof (meeting as any).notes === "string") {
        parts.push(
          <Text key="notes" style={styles.detailText}>
            Notes: {(meeting as any).notes}
          </Text>
        );
      }

      if (!parts.length) {
        try {
          const s = JSON.stringify(meeting, null, 2);
          parts.push(
            <Text key="raw" style={styles.detailText}>
              {s.length > 500 ? s.slice(0, 500) + "…" : s}
            </Text>
          );
        } catch {
          parts.push(<Text key="raw" style={styles.detailText}>[No detailed fields]</Text>);
        }
      }
      return parts;
    };

    return (
      <View style={styles.meetingWrapper}>
        <View style={styles.timeColumn}>
          <Text style={styles.timeText}>{rawPlanTime}</Text>
          <View style={styles.timeLine} />
        </View>

        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => setExpanded((s) => !s)}
          style={[
            styles.card,
            expanded && styles.cardExpanded,
            isMet && styles.cardDone,
          ]}
        >
          <View style={styles.cardRow}>
            <Image source={ICON_MAIL} style={styles.cardIcon} />

            <View style={styles.cardBody}>
              <Text
                style={styles.cardTitle}
                numberOfLines={expanded ? undefined : 2}
                ellipsizeMode="tail"
                accessibilityRole="header"
              >
                Meeting with {label}
              </Text>

              <View style={styles.cardMeta}>
                <View style={styles.smallDot} />
                <Text style={styles.metaSmall} numberOfLines={1} ellipsizeMode="tail">
                  {planMode}
                </Text>
                <View style={styles.etaIcon} />
                <Text style={styles.metaSmall} numberOfLines={1} ellipsizeMode="tail">
                  {rawPlanTime}
                </Text>
              </View>

              {expanded ? (
                <View style={styles.detailsBlock}>
                  {renderDetails()}
                </View>
              ) : null}
            </View>

            {isMet ? (
              <View style={styles.doneBadge}>
                <Text style={styles.doneBadgeTxt}>Done</Text>
              </View>
            ) : (
              <View style={isAI ? styles.aiBadge : styles.manualBadge}>
                <Text style={styles.aiBadgeTxt}>{isAI ? "AI" : "Manual"}</Text>
              </View>
            )}
          </View>

          <View style={styles.cardFooter}>
            {!isMet && (
              <Pressable onPress={goToPostCall} style={styles.postCall}>
                <View style={styles.sunIcon} />
                <Text style={styles.postCallTxt}>Post-call</Text>
              </Pressable>
            )}

            <Text style={styles.expandHint}>{expanded ? "Tap to collapse" : "Tap to expand"}</Text>
          </View>
        </TouchableOpacity>
      </View>
    );
  };

  const selectedDayShort = `${dayNamesShort[selectedDate.getDay()]} ${selectedDate.getDate()}`;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={[styles.container, { backgroundColor: "#0D47A1" }]}>
        {/* Top header */}
        <View style={styles.header}>
          <Image source={LOGO} style={styles.headerIcon} />
          <Text style={styles.headerTitle}>Calendar</Text>
        </View>

        {/* Month box + 7-day strip */}
        <View style={styles.monthBox}>
          <Text style={styles.monthBoxTitle}>
            {monthNames[sevenDays[0].getMonth()]}
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.daysRow}
          >
            {sevenDays.map((d) => {
              const isSelected = d.toDateString() === selectedDate.toDateString();
              return (
                <Pressable
                  key={d.toDateString()}
                  onPress={() => setSelectedDate(d)}
                  style={styles.dayPill}
                >
                  <Text
                    style={[
                      styles.dayLabel,
                      isSelected && { fontWeight: "700" },
                    ]}
                  >
                    {dayNamesShort[d.getDay()]}
                  </Text>
                  <View
                    style={[
                      styles.dayCircle,
                      isSelected && styles.dayCircleSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNumber,
                        isSelected && { color: "#0D47A1" },
                      ]}
                    >
                      {d.getDate()}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Content area */}
        <View style={styles.contentArea}>
          <View style={styles.todoHeaderContainer}>
            <View style={styles.todoHeaderRow}>
              <View style={styles.todoLeft}>
                <View style={styles.todoIcon} />
                <Text style={styles.todoTitleNew}> To-do List</Text>
              </View>
            </View>

            <View style={styles.todoHeaderRow}>
              <View style={styles.todoRight}>
                <Text style={styles.todoDayText}>{selectedDayShort}</Text>
                <View style={styles.todoBadge}>
                  <Text style={styles.todoBadgeTxt}>
                    {todaysMeetings.length} meetings
                  </Text>
                </View>
                <View
                  style={[styles.todoBadge, { backgroundColor: "#e0edff" }]}
                >
                  <Text style={[styles.todoBadgeTxt, { color: "#1E4DB3" }]}>
                    3 Tasks
                  </Text>
                </View>

                <Pressable onPress={navigateToAddPlan} style={styles.addIcon}>
                  <Text style={styles.addIconTxt}>+</Text>
                </Pressable>
              </View>
            </View>
          </View>

          {/* Meetings list */}
          <View style={{ flex: 1 }}>
            {loading ? (
              <ActivityIndicator
                size="large"
                color="#1E4DB3"
                style={{ marginTop: 40 }}
              />
            ) : error ? (
              <Text style={styles.errorText}>{error}</Text>
            ) : todaysMeetings.length === 0 ? (
              <Text style={styles.emptyText}>
                No meetings for selected day.
              </Text>
            ) : (
              <ScrollView contentContainerStyle={{ paddingBottom: 60 }}>
                {todaysMeetings.map((meeting, idx) => (
                  <MeetingCard
                    key={`${idx}-${String(extractLabel(meeting)).slice(0, 40)}`}
                    meeting={meeting}
                    idx={idx}
                  />
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F6FAFF" },
  container: {
    flex: 1,
    paddingHorizontal: 12,
    paddingTop: 8,
    backgroundColor: "#0D47A1",
  },
  contentArea: {
    flex: 1,
    backgroundColor: "#F6FAFF",
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 10,
    flexDirection: "column",
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-evenly",
    marginBottom: 6,
  },
  headerIcon: { width: 36, height: 36, tintColor: "#fff" },
  headerTitle: { fontSize: 30, fontWeight: "800", color: "#fff" },

  monthBox: {
    padding: 10,
    borderRadius: 14,
    backgroundColor: "transparent",
    marginBottom: 10,
  },
  monthBoxTitle: {
    color: "#fff",
    fontWeight: "700",
    marginBottom: 8,
    fontSize: 16,
  },
  daysRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 5,
  },
  dayPill: { alignItems: "center", marginHorizontal: 3 },
  dayLabel: { fontSize: 12, color: "#cfe3ff" },
  dayCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#103a76",
    marginTop: 6,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#cfe3ff",
  },
  dayCircleSelected: {
    backgroundColor: "#fff",
    borderColor: "#0D47A1",
  },
  dayNumber: { fontWeight: "700", color: "#fff" },

  // To-do header
  todoHeaderContainer: { flexDirection: "column", marginBottom: 12 },
  todoHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginVertical: 4,
  },

  todoLeft: { flexDirection: "row", alignItems: "center" },
  todoIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#DFF1FF",
    marginRight: 10,
  },
  todoTitleNew: { fontSize: 18, fontWeight: "800", color: "#15314a" },
  todoDayText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#15314a",
    marginRight: 10,
  },
  todoRight: { flexDirection: "row", alignItems: "center" },
  todoBadge: {
    backgroundColor: "#3F8CFF",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 18,
    marginLeft: 8,
  },
  todoBadgeTxt: { color: "#fff", fontWeight: "700", fontSize: 13 },

  // Add (+) button
  addIcon: {
    backgroundColor: "#1E4DB3",
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
  addIconTxt: { color: "#fff", fontSize: 20, fontWeight: "700" },

  // Meeting card visuals
  meetingWrapper: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginTop: 12,
    paddingHorizontal: 2,
  },
  timeColumn: { width: 92, alignItems: "flex-start", paddingTop: 0 },
  timeText: { color: "#6f7a88", fontWeight: "700", fontSize: 12, marginTop: 6 },
  timeLine: {
    position: "absolute",
    left: 44,
    top: 10,
    width: 2,
    backgroundColor: "#e6f0ff",
    height: "100%",
    zIndex: -1,
  },

  card: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: "#e6f0ff",
    overflow: "hidden",
  },
  cardDone: {
    backgroundColor: "#F3FFF6",
    borderColor: "#DFF6E8",
  },
  cardExpanded: {
    backgroundColor: "#fbfdff",
    borderColor: "#cfe3ff",
    paddingBottom: 14,
  },
  cardRow: { flexDirection: "row", alignItems: "center" },
  cardIcon: { width: 40, height: 40, marginRight: 10, flexShrink: 0 },
  cardBody: {
    flex: 1,
    minWidth: 0,
    overflow: "hidden",
  },
  cardTitle: {
    fontWeight: "800",
    fontSize: 15,
    color: "#15314a",
    flexShrink: 1,
  },
  cardMeta: { flexDirection: "row", alignItems: "center", marginTop: 6 },
  smallDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#0D47A1",
    marginRight: 6,
  },
  metaSmall: { color: "#7f8b99", fontSize: 12, marginRight: 8, flexShrink: 1 },
  etaIcon: { width: 10, height: 10, backgroundColor: "#a0a8b3", marginRight: 6 },

  detailsBlock: {
    marginTop: 10,
    backgroundColor: "#f6fbff",
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e6f0ff",
  },
  detailText: { color: "#435163", fontSize: 13, marginBottom: 4 },

  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
    paddingHorizontal: 5,
  },
  aiBadge: {
    backgroundColor: "#E4ECFF",
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 14,
    alignSelf: "flex-start",
    marginLeft: 6,
  },
  manualBadge: {
    backgroundColor: "#FFF0E0",
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 14,
    alignSelf: "flex-start",
    marginLeft: 6,
  },
  aiBadgeTxt: { fontWeight: "800", color: "#1E4DB3", fontSize: 12 },

  doneBadge: {
    backgroundColor: "#E9F6EA",
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 14,
    alignSelf: "flex-start",
    marginLeft: 6,
    borderWidth: 1,
    borderColor: "#DFF6E8",
  },
  doneBadgeTxt: { fontWeight: "800", color: "#2E8B57", fontSize: 12 },

  postCall: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff7e6",
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: "#f0d87a",
  },
  postCallTxt: { color: "#8a6b00", fontWeight: "700", fontSize: 12 },
  sunIcon: {
    width: 10,
    height: 10,
    backgroundColor: "#FFD166",
    borderRadius: 5,
    marginRight: 8,
  },

  expandHint: { color: "#7f8b99", fontSize: 12 },

  errorText: { color: "red", textAlign: "center", marginTop: 20 },
  emptyText: { color: "#666", textAlign: "center", marginTop: 20 },
});
