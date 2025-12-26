// app/(tabs)/prePlanCalander.tsx
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View
} from "react-native";
import { useAuthApi } from "../hooks/authApi";

import { ImageBackground } from "react-native";

// const ICON_MAIL = require("../../assets/images/Letter.png");
const BACKGROUND = require("../../assets/images/background.png");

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

function addDays(d: Date, days: number) {
  const n = new Date(d);
  n.setDate(n.getDate() + days);
  return n;
}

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
    `${yyyy}-${mm}-${dd}`,
  ];
}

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

function extractLabel(meeting: MeetingRaw) {
  if (typeof meeting === "string") return meeting;
  if (!meeting || typeof meeting !== "object") return String(meeting);

  if (typeof (meeting as any).customer === "string" && (meeting as any).customer.trim()) return (meeting as any).customer;
  if (typeof (meeting as any).name === "string" && (meeting as any).name.trim()) return (meeting as any).name;
  if (typeof (meeting as any).company === "string" && (meeting as any).company.trim()) return (meeting as any).company;
  if (typeof (meeting as any).title === "string" && (meeting as any).title.trim()) return (meeting as any).title;

  if ((meeting as any).customer && typeof (meeting as any).customer === "object") {
    const cust = (meeting as any).customer;
    if (typeof cust.name === "string" && cust.name.trim()) return cust.name;
    if (typeof cust.company === "string" && cust.company.trim()) return cust.company;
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
  const v = (meeting as any).ai_generated;
  if (v === true) return true;
  if (typeof v === "string") return v.toLowerCase() === "true";
  return false;
}

function extractTimeFromMaybeDatetime(raw?: string): string | undefined {
  if (!raw || typeof raw !== "string") return undefined;
  const s = raw.trim();
  const isoMatch = s.match(/\b(\d{4}-\d{2}-\d{2})[T\s]+(\d{1,2}:\d{2}(?::\d{2})?)(?:\.\d+)?(?:Z|[+\-]\d{2}:\d{2})?\b/);
  if (isoMatch) return isoMatch[2];
  const dtMatch = s.match(/\b(?:\d{4}[-/]\d{1,2}[-/]\d{1,2})\s+(\d{1,2}:\d{2}(?::\d{2})?)\b/);
  if (dtMatch) return dtMatch[1];
  const timeAny = s.match(/\b(\d{1,2}:\d{2}(?::\d{2})?)\b/);
  if (timeAny) return timeAny[1];
  return undefined;
}

function parsePlanTime(plan_time?: string): { minutes: number | null; display: string } {
  if (!plan_time || typeof plan_time !== "string") return { minutes: null, display: "—" };
  const raw = plan_time.trim();
  const timePart = extractTimeFromMaybeDatetime(raw);
  const candidate = timePart ? timePart : raw;
  const normalized = candidate.replace(/\./g, "").replace(/\s+/g, " ").trim();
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

// Helper to format plan_time arrays/strings into an interval string like "8:00 AM — 11:00 AM"
function formatPlanTimeInterval(plan_time: any): string {
  if (!plan_time) return "—";
  if (Array.isArray(plan_time) && plan_time.length > 0) {
    const first = parsePlanTime(String(plan_time[0]));
    const last = parsePlanTime(String(plan_time[plan_time.length - 1]));
    if (first.display !== "—" && last.display !== "—") return `${first.display} — ${last.display}`;
    if (first.display !== "—") return first.display;
    return plan_time.map(String).join(" — ");
  }
  if (typeof plan_time === "string") {
    const p = parsePlanTime(plan_time);
    return p.display !== "—" ? p.display : plan_time;
  }
  try {
    return String(plan_time);
  } catch {
    return "—";
  }
}

export default function PrePlanCalander() {
  const { get, isLoaded, isSignedIn } = useAuthApi();
  const router = useRouter();

  const today = useMemo(() => new Date(), []);

  const WINDOW_WIDTH = Dimensions.get("window").width;
  const PAGE_WIDTH = WINDOW_WIDTH - 24;

  const WEEKS_AROUND = 4;
  const TOTAL_WEEKS = WEEKS_AROUND * 2 + 1;
  const centerIndex = WEEKS_AROUND;

  const weeks = useMemo(() => {
    const arr: Date[][] = [];
    for (let i = 0; i < TOTAL_WEEKS; i++) {
      const offset = (i - centerIndex) * 7;
      const base = addDays(today, offset);
      arr.push(buildSevenDayWindow(base));
    }
    return arr;
  }, [today]);

  const [displayedWeekIndex, setDisplayedWeekIndex] = useState<number>(centerIndex);
  const [selectedDate, setSelectedDate] = useState<Date>(today);
  const [todaysMeetings, setTodaysMeetings] = useState<MeetingRaw[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const scrollRef = useRef<ScrollView | null>(null);
  const mountedRef = useRef(false);

  useEffect(() => {
    if (scrollRef.current) {
      setTimeout(() => {
        scrollRef.current?.scrollTo({ x: centerIndex * PAGE_WIDTH, animated: false });
      }, 0);
    }
    mountedRef.current = true;
  }, [PAGE_WIDTH]);

  const goBack = () => {
    try {
      router.replace("/(tabs)/prePlanCalander");
    } catch {
      router.replace("/(tabs)");
    }
  };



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
          setLoading(false);
          return;
        }

        let payload = resp?.data ?? {};
        if (payload?.calendar_meetings) payload = payload.calendar_meetings;
        if (Array.isArray(payload)) {
          setTodaysMeetings(payload);
          setLoading(false);
          return;
        }

        const keys = candidateDateKeys(d);
        let found: MeetingRaw[] = [];
        for (const k of keys) {
          if (Array.isArray((payload as any)[k])) {
            found = (payload as any)[k];
            break;
          }
        }
        if (!found.length && Array.isArray((payload as any).meetings)) found = (payload as any).meetings;
        if (!found.length && Array.isArray((payload as any).data)) found = (payload as any).data;

        if (!found.length && typeof payload === "object") {
          const availableKeys = Object.keys(payload || {});
          const ddmmyyyy = `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
          const ddmm = `${pad(d.getDate())}-${pad(d.getMonth() + 1)}`;
          const mmdd = `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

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
              simple.includes(mmdd) ||
              simple === `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
            ) {
              if (Array.isArray((payload as any)[k])) {
                found = (payload as any)[k];
                break;
              }
            }
          }
        }

        if (!Array.isArray(found)) found = [];

        try {
          found.sort((a: any, b: any) => {
            const pa = parsePlanTime(Array.isArray(a?.plan_time) ? String(a?.plan_time[0]) : a?.plan_time);
            const pb = parsePlanTime(Array.isArray(b?.plan_time) ? String(b?.plan_time[0]) : b?.plan_time);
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

  const MeetingCard = ({ meeting, idx }: { meeting: MeetingRaw; idx: number }) => {
    const label = extractLabel(meeting);

    const rawPlanSource = typeof meeting === "object" && (meeting as any).plan_time ? (meeting as any).plan_time : undefined;
    let timeOnly = "—";
    if (Array.isArray(rawPlanSource) && rawPlanSource.length > 0) {
      const t0 = parsePlanTime(String(rawPlanSource[0]));
      const t1 = rawPlanSource.length > 1 ? parsePlanTime(String(rawPlanSource[rawPlanSource.length - 1])) : null;
      if (t0.display !== "—" && t1 && t1.display !== "—") timeOnly = `${t0.display} — ${t1.display}`;
      else if (t0.display !== "—") timeOnly = t0.display;
      else timeOnly = rawPlanSource.map(String).join(" — ");
    } else if (typeof rawPlanSource === "string") {
      const parsed = parsePlanTime(rawPlanSource);
      timeOnly = parsed.display && parsed.display !== "—" ? parsed.display : timeOnly;
    } else {
      timeOnly = (idx % 3 === 0 ? "8:00 AM" : idx % 3 === 1 ? "11:00 AM" : "4:00 PM");
    }

    const planMode = typeof meeting === "object" && (meeting as any).plan_mode ? String((meeting as any).plan_mode) : (idx % 3 === 0 ? "Direct Meet" : idx % 3 === 1 ? "Phone" : "Business Meet");
    const isAI = extractAiFlag(meeting);
    const callstatus = (meeting && typeof meeting === "object" && (meeting as any).callstatus) || "";
    const isMet = typeof callstatus === "string" && callstatus.trim().toLowerCase() === "met";

    const postPlanId = (typeof meeting === "object" && meeting) ? ((meeting as any).post_plan_id ?? "") : "";
    const customerId = (typeof meeting === "object" && meeting) ? ((meeting as any).customer_id ?? "") : "";

    const goToPostCall = () => {
      try {
        const meetingObj = (typeof meeting === "object" && meeting) ? meeting : { raw: meeting };
        const encodedMeeting = encodeURIComponent(JSON.stringify(meetingObj));

        router.push({
          pathname: "/post-sales-entry-screen",
          params: {
            customer: label,
            date: formatDateDDMMYYYY(selectedDate),
            plan_mode: planMode,
            plan_time: timeOnly,
            callstatus: (meetingObj as any).callstatus ?? "",
            post_plan_id: postPlanId,
            customer_id: (meetingObj as any).customer_id ?? "",
            notes: (meetingObj as any).notes ?? "",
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

const goToRecording = async () => {
  if (!postPlanId) return;

  try {
    const resp = await get(
      `meeting_transcription/status?post_plan_id=${encodeURIComponent(
        String(postPlanId)
      )}`
    );

    // ❌ Not started / no transcription
    if (!resp?.data || resp.data.success === false) {
      router.push({
        pathname: "/meeting-recording",
        params: { post_plan_id: String(postPlanId) },
      });
      return;
    }

    // ✅ Transcription exists → go to status page
    router.push({
      pathname: "/meeting-transcription-status",
      params: { post_plan_id: String(postPlanId) },
    });
  } catch (err) {
    console.warn("Status check failed, fallback to recording:", err);

    // ❌ API failure → fallback
    router.push({
      pathname: "/meeting-recording",
      params: { post_plan_id: String(postPlanId) },
    });
  }
};

  const goToMailDraft = () => {
  if (!postPlanId) return;

  router.push({
    pathname: "/mail-draft",
    params: {
      post_plan_id: String(postPlanId),
    },
  });
};


    const usedKeys = new Set<string>([
      "customer",
      "plan_mode",
      "plan_time",
      "ai_generated",
      "callstatus",
      "customer_id",
      "post_plan_id",
    ]);

    const detailsOutside: Array<[string, string]> = [];
    if (typeof meeting === "object" && meeting) {
      try {
        for (const [k, v] of Object.entries(meeting)) {
          if (usedKeys.has(k)) continue;
          let displayVal: string;
          if (v === null || v === undefined) displayVal = "—";
          else if (typeof v === "string") displayVal = v.trim() === "" ? "—" : v;
          else {
            try { displayVal = typeof v === "object" ? JSON.stringify(v) : String(v); } catch { displayVal = String(v); }
          }
          detailsOutside.push([k, displayVal]);
        }
      } catch {
        // ignore
      }
    }

    return (
      <View style={{ marginBottom: 12 }}>
        <View style={styles.meetingWrapper}>
          <View style={styles.timeColumn}>
            <Text style={styles.timeText}>{timeOnly}</Text>
          </View>

          <View style={[styles.card, isMet && styles.cardDone]}>
            {/* Top row: image left (kept), spacer to preserve left column width */}
            <View style={styles.cardRow}>
              <View style={{ width: 92, alignItems: "center", marginRight: 12 }}>
                {/* <Image source={ICON_MAIL} style={styles.cardIcon} /> */}
              </View>
              <View style={{ flex: 1 }} />
                 <View style={styles.endStatusWrap} pointerEvents="none">
                {isMet ? (
                  <View style={styles.doneBadge}><Text style={styles.doneBadgeTxt}>Done</Text></View>
                ) : (
                  <View style={isAI ? styles.aiBadge : styles.manualBadge}><Text style={styles.aiBadgeTxt}>{isAI ? "AI" : "Manual"}</Text></View>
                )}
              </View>
            </View>

            {/* Full-width block under image: meeting title + meta, with status at end */}
            <View style={styles.fullUnderImageRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle} accessibilityRole="header">
                  Meeting with {extractLabel(meeting)} {customerId ? <Text style={{ fontSize: 13, color: "#7f8b99", fontWeight: "600" }}>({customerId})</Text> : null}
                </Text>

                <View style={[styles.cardMeta, { marginTop: 6 }]}>
                  <View style={styles.smallDot} />
                  <Text style={styles.metaSmall}>{planMode}</Text>

                  {postPlanId ? (
                    <>
                      <View style={styles.smallDot} />
                      <Text style={[styles.metaSmall, { fontWeight: "800" }]}>ID: {postPlanId}</Text>
                    </>
                  ) : null}
                </View>

                <View style={styles.cardMeta}>
                  <View style={styles.smallDot} />
                  <Text style={styles.metaSmall}>{timeOnly}</Text>
                </View>
              </View>

           
            </View>

            {/* details under the full block */}
            {detailsOutside.length > 0 && (
              <View style={styles.detailsBlock}>
                {detailsOutside.map(([k, v]) => (
                  <View key={k} style={{ marginBottom: 6 }}>
                    <Text style={styles.detailKey}>{k}</Text>
                    <Text style={styles.detailText}>{v}</Text>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.cardFooter}>
  {!isMet && (
    <Pressable onPress={goToPostCall} style={styles.postCall}>
      <View style={styles.sunIcon} />
      <Text style={styles.postCallTxt}>Post-call</Text>
    </Pressable>
  )}

  <View style={{ flexDirection: "row", alignItems: "center" }}>
    {/* Recording */}
    <Pressable
      onPress={goToRecording}
      disabled={!postPlanId}
      style={({ pressed }) => [
        styles.recordBtn,
        !postPlanId && styles.recordBtnDisabled,
        pressed && postPlanId ? { opacity: 0.75 } : {},
      ]}
    >
      <Text style={styles.recordBtnTxt}>
        {postPlanId ? "Recording" : "No recording"}
      </Text>
    </Pressable>

    {/* Send Mail */}
     {isMet && (
   <Pressable
  onPress={goToMailDraft}
  disabled={!postPlanId}
  style={({ pressed }) => [
    styles.mailBtn,
    !postPlanId && styles.mailBtnDisabled,
    pressed && postPlanId ? { opacity: 0.75 } : {},
  ]}
>
  <Text style={styles.mailBtnTxt}>Send Mail</Text>
</Pressable>
      )}
  </View>
</View>

          </View>
        </View>
      </View>
    );
  };

  const onSelectDay = (d: Date, weekIdx: number) => {
    setSelectedDate(new Date(d));
    setDisplayedWeekIndex(weekIdx);
  };

  const onWeekScrollEnd = (e: any) => {
    const x = e.nativeEvent.contentOffset.x || 0;
    const page = Math.round(x / PAGE_WIDTH);
    if (page >= 0 && page < weeks.length) {
      setDisplayedWeekIndex(page);
      const week = weeks[page];
      const inWeek = week.some((wd) => wd.toDateString() === selectedDate.toDateString());
      if (!inWeek) setSelectedDate(week[0]);
    }
  };

  const selectedDayShort = `${dayNamesShort[selectedDate.getDay()]} ${selectedDate.getDate()}`;

  return (
    <ImageBackground
    source={BACKGROUND}
    style={{ flex: 1 }}
    resizeMode="cover"
  >
    <SafeAreaView style={[styles.safe, { backgroundColor: "transparent" }]}>
      <View style={[styles.container, { backgroundColor: "transparent" }]}>
        <View style={styles.header}>
          {/* <Pressable onPress={goBack} style={{ position: "absolute", left: 12, top: 6, zIndex: 20 }}>
            <Text style={{ color: "#070606ff", fontSize: 20, fontWeight: "700" }}>←</Text>
          </Pressable> */}

         
          <Text style={styles.headerTitle}>Calendar</Text>
        </View>

        <View style={styles.monthBox}>
          <Text style={styles.monthBoxTitle}>
            {monthNames[weeks[displayedWeekIndex][0].getMonth()]}
          </Text>

          <ScrollView
            ref={scrollRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 12 }}
            onMomentumScrollEnd={onWeekScrollEnd}
          >
            {weeks.map((week, wi) => {
              return (
                <View key={wi} style={[styles.weekPage, { width: PAGE_WIDTH }]}>
                  <View style={styles.daysRow}>
                    {week.map((d) => {
                      const isSelected = d.toDateString() === selectedDate.toDateString();
                      return (
                        <Pressable
                          key={d.toDateString()}
                          onPress={() => onSelectDay(d, wi)}
                          style={styles.dayPill}
                        >
                          <Text style={[styles.dayLabel, isSelected && { fontWeight: "700", color: '#0d0b0bff' }]}>
                            {dayNamesShort[d.getDay()]}
                          </Text>
                          <View style={[styles.dayCircle, isSelected && styles.dayCircleSelected]}>
                            <Text style={[styles.dayNumber, isSelected && { color: "#0D47A1" }]}>{d.getDate()}</Text>
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              );
            })}
          </ScrollView>
        </View>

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

                <Pressable onPress={navigateToAddPlan} style={styles.addIcon}>
                  <Text style={styles.addIconTxt}>+</Text>
                </Pressable>
              </View>
            </View>
          </View>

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
              <ScrollView contentContainerStyle={{ paddingBottom: 150 }}>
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
    </ImageBackground>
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
  headerTitle: { fontSize: 30, fontWeight: "800", color: "#161010ff" },

  monthBox: {
    padding: 10,
    borderRadius: 14,
    backgroundColor: "transparent",
    marginBottom: 10,
  },
  monthBoxTitle: {
    color: "#0b0b0bff",
    fontWeight: "700",
    marginBottom: 8,
    fontSize: 16,
  },
  weekPage: {
    justifyContent: "center",
  },
  daysRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 5,
  },
  dayPill: { alignItems: "center", marginHorizontal: 3 },
  dayLabel: { fontSize: 12, color: "#030304ff" },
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

  meetingWrapper: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginTop: 12,
    paddingHorizontal: 2,
  },
  timeColumn: { width: 72, alignItems: "flex-start", paddingTop: 0 },
  timeText: { color: "#eaebecff", fontWeight: "700", fontSize: 13, marginTop: 6 },

  card: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e6f0ff",
    overflow: "hidden",
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  cardDone: {
    backgroundColor: "#F3FFF6",
    borderColor: "#DFF6E8",
  },
  cardRow: { flexDirection: "row", alignItems: "flex-start" },
  cardIcon: { width: 44, height: 44, marginBottom: 6, flexShrink: 0 },
  cardBody: {
    flex: 1,
    minWidth: 0,
    overflow: "hidden",
  },
  cardTitle: {
    fontWeight: "800",
    fontSize: 16,
    color: "#15314a",
    flexShrink: 1,
  },
  cardMeta: { flexDirection: "row", alignItems: "center", marginTop: 8 },
  smallDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#0D47A1",
    marginRight: 8,
  },
  metaSmall: { color: "#153e6dff", fontSize: 12, marginRight: 10, flexShrink: 1 },

  detailsBlock: {
    marginTop: 12,
    backgroundColor: "#f6fbff",
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e6f0ff",
  },
  detailKey: { fontSize: 12, fontWeight: '700', color: '#345' },
  detailText: { color: "#c7cdd4ff", fontSize: 13, marginBottom: 4 },

  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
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
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "#f0d87a",
  },
  postCallTxt: { color: "#8a6b00", fontWeight: "700", fontSize: 13 },
  sunIcon: {
    width: 10,
    height: 10,
    backgroundColor: "#FFD166",
    borderRadius: 5,
    marginRight: 8,
  },

  recordBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: '#1E4DB3',
  },
  recordBtnDisabled: {
    backgroundColor: '#d6e0f6',
  },
  recordBtnTxt: { color: '#fff', fontWeight: '800' },

  expandHint: { color: "#7f8b99", fontSize: 12 },

  errorText: { color: "red", textAlign: "center", marginTop: 20 },
  emptyText: { color: "#666", textAlign: "center", marginTop: 20 },

  fullUnderImageRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginTop: 12,
  },
  endStatusWrap: { justifyContent: "center", marginLeft: 12 },

  mailBtn: {
  paddingHorizontal: 14,
  paddingVertical: 8,
  borderRadius: 14,
  backgroundColor: "#2E7D32",
  marginLeft: 8,
},
mailBtnDisabled: {
  backgroundColor: "#cfe6d3",
},
mailBtnTxt: {
  color: "#fff",
  fontWeight: "800",
},
});
