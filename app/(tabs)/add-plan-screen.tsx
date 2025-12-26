// app/add-plan-screen.tsx
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuthApi } from "../hooks/authApi";
const background = require("../../assets/images/background.png");

function pad(n: number) {
  return String(n).padStart(2, "0");
}
function formatDateDDMMYYYY(d: Date) {
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}
function parseDDMMYYYY(s?: string): Date | null {
  if (!s) return null;
  const parts = s.split("-");
  if (parts.length !== 3) return null;
  const [dd, mm, yyyy] = parts;
  const d = new Date(Number(yyyy), Number(mm) - 1, Number(dd));
  return isNaN(d.getTime()) ? null : d;
}

// allowed plan modes
const PLAN_MODES = [
  "Online",
  "Business Entertainment",
  "Business Courtesy",
  "Direct Meet",
  "Phone",
] as const;
type PlanMode = (typeof PLAN_MODES)[number];

// map UI label -> API integer
const PLAN_MODE_MAPPING: Record<string, number> = {
  "Online": 1,
  "Business Entertainment": 5,
  "Business Courtesy": 4,
  "Direct Meet": 2,
  "Phone": 3,
};

// reverse mapping: number -> label
const PLAN_MODE_LABEL_FROM_NUMBER: Record<number, string> = {
  1: "Online",
  2: "Direct Meet",
  3: "Phone",
  4: "Business Courtesy",
  5: "Business Entertainment",
};

/** parse "HH:MM" or "HH:MM:SS" -> Date (today + time) */
function parseTimeStringToDate(s?: string): Date | null {
  if (!s) return null;
  const m = s.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  const ss = m[3] ? Number(m[3]) : 0;
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59 || ss < 0 || ss > 59) return null;
  const d = new Date();
  d.setHours(hh, mm, ss, 0);
  return d;
}

/** parse time range param like '["10:30:00","11:30:00")' or simple bracketed/comma string */
function parseTimeRangeParam(rangeStr?: string): [Date | null, Date | null] {
  if (!rangeStr) return [null, null];
  const m = rangeStr.match(/"([^"]+)"\s*,\s*"([^"]+)"/);
  if (m) {
    return [parseTimeStringToDate(m[1]) ?? null, parseTimeStringToDate(m[2]) ?? null];
  }
  const parts = rangeStr.replace(/[\[\]\(\)\s]/g, "").split(",");
  if (parts.length >= 2) {
    return [parseTimeStringToDate(parts[0]) ?? null, parseTimeStringToDate(parts[1]) ?? null];
  }
  return [null, null];
}

export default function PostSalesEntryScreen() {
  const router = useRouter();
  // accept params including ai_generated and suggestion_id and optional time/notes
  const params = useLocalSearchParams<{
    customer?: string;
    date?: string;
    plan_mode?: string;
    suggestion_id?: string;
    ai_generated?: string;
    start_time?: string;
    end_time?: string;
    time?: string;
    notes?: string;
    review?: string;
  }>();
  const { get, post, patch, isLoaded } = useAuthApi();

  // --- derive "initial" values from params (used for first render and for syncing below) ---
  const initialCustomer = typeof params.customer === "string" ? params.customer : "";
  const initialPlanModeRaw = typeof params.plan_mode === "string" ? params.plan_mode : "";

  let initialPlanMode = "";
  if (initialPlanModeRaw) {
    const asNum = Number(initialPlanModeRaw);
    if (!Number.isNaN(asNum) && PLAN_MODE_LABEL_FROM_NUMBER[asNum]) {
      initialPlanMode = PLAN_MODE_LABEL_FROM_NUMBER[asNum];
    } else if (PLAN_MODES.includes(initialPlanModeRaw as PlanMode)) {
      initialPlanMode = initialPlanModeRaw;
    } else {
      const found = (PLAN_MODES as readonly string[]).find((m) => m.toLowerCase() === initialPlanModeRaw.toLowerCase());
      if (found) initialPlanMode = found;
    }
  }

  const initialDateObj = parseDDMMYYYY(params.date ?? "") ?? new Date();
  const initialDate = formatDateDDMMYYYY(initialDateObj);

  // parse times/notes from params (but we'll sync into state in useEffect as well)
  const [paramStartFromRange, paramEndFromRange] = parseTimeRangeParam(typeof params.time === "string" ? params.time : undefined);
  const paramStartSimple = paramStartFromRange ?? parseTimeStringToDate(typeof params.start_time === "string" ? params.start_time : undefined);
  const paramEndSimple = paramEndFromRange ?? parseTimeStringToDate(typeof params.end_time === "string" ? params.end_time : undefined);
  const initialReview = (typeof params.notes === "string" && params.notes) ? params.notes : (typeof params.review === "string" ? params.review : "");

  // ----- UI state (will be kept in sync with params on every params change) -----
  const [customer, setCustomer] = useState<string>(initialCustomer);
  const [planMode, setPlanMode] = useState<string>(initialPlanMode);
  const [showPlanOptions, setShowPlanOptions] = useState<boolean>(false);
  const [review, setReview] = useState<string>(initialReview);

  const defaultStart = new Date();
  defaultStart.setHours(10, 30, 0, 0);

  const [startTimeObj, setStartTimeObj] = useState<Date>(paramStartSimple ?? defaultStart);
  const [endTimeObj, setEndTimeObj] = useState<Date>(paramEndSimple ?? new Date((paramStartSimple ?? defaultStart).getTime() + 60 * 60 * 1000));
  const [showStartPicker, setShowStartPicker] = useState<boolean>(false);
  const [showEndPicker, setShowEndPicker] = useState<boolean>(false);

  const [dateObj, setDateObj] = useState<Date>(initialDateObj);
  const [date, setDate] = useState<string>(initialDate);
  const [showPicker, setShowPicker] = useState<boolean>(false);

  // suggestionId and aiGenerated must be stateful so changes reflect when params change (no remount)
  const [suggestionIdState, setSuggestionIdState] = useState<string | undefined>(typeof params.suggestion_id === "string" ? params.suggestion_id : undefined);
  const aiGeneratedFromParam = typeof params.ai_generated === "string" ? params.ai_generated === "true" : undefined;
  const [aiGeneratedState, setAiGeneratedState] = useState<boolean>(aiGeneratedFromParam === undefined ? (suggestionIdState ? true : false) : aiGeneratedFromParam);

  const [loading, setLoading] = useState<boolean>(false);

  // --- SYNC: whenever params change, update component state so navigator push with new queries updates fields ---
  useEffect(() => {
    // customer / planMode / date
    setCustomer(initialCustomer);
    setPlanMode(initialPlanMode);
    const newDateObj = parseDDMMYYYY(params.date ?? "") ?? new Date();
    setDateObj(newDateObj);
    setDate(formatDateDDMMYYYY(newDateObj));

    // times: parse again from params (time / start_time / end_time)
    const [pStartFromRange, pEndFromRange] = parseTimeRangeParam(typeof params.time === "string" ? params.time : undefined);
    const pStart = pStartFromRange ?? parseTimeStringToDate(typeof params.start_time === "string" ? params.start_time : undefined);
    const pEnd = pEndFromRange ?? parseTimeStringToDate(typeof params.end_time === "string" ? params.end_time : undefined);

    if (pStart) setStartTimeObj(pStart);
    else setStartTimeObj(defaultStart);

    if (pEnd) {
      setEndTimeObj(pEnd);
    } else {
      setEndTimeObj(new Date((pStart ?? defaultStart).getTime() + 60 * 60 * 1000));
    }

    // notes / review
    const newReview = (typeof params.notes === "string" && params.notes) ? params.notes : (typeof params.review === "string" ? params.review : "");
    setReview(newReview);

    // suggestion id and ai_generated
    setSuggestionIdState(typeof params.suggestion_id === "string" ? params.suggestion_id : undefined);
    const explicitAIGen = typeof params.ai_generated === "string" ? params.ai_generated === "true" : undefined;
    setAiGeneratedState(explicitAIGen === undefined ? (typeof params.suggestion_id === "string" ? true : false) : explicitAIGen);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(params)]); // stringify so that shallow-equality doesn't block updates

  const canSubmit = useMemo(
    () =>
      customer.trim() !== "" &&
      date.trim() !== "" &&
      PLAN_MODES.includes(planMode as PlanMode),
    [customer, date, planMode]
  );

  const onSelectDate = (_event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === "android") setShowPicker(false);
    if (selected) {
      setDateObj(selected);
      setDate(formatDateDDMMYYYY(selected));
    }
  };

  const onStartTimeChange = (_evt: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === "android") setShowStartPicker(false);
    if (selected) {
      setStartTimeObj(selected);
      if (endTimeObj.getTime() < selected.getTime()) {
        setEndTimeObj(new Date(selected.getTime()));
      }
    }
  };

  const onEndTimeChange = (_evt: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === "android") setShowEndPicker(false);
    if (selected) {
      setEndTimeObj(selected);
    }
  };

  const handleBack = () => {
    if (router?.canGoBack && router.canGoBack()) {
      router.back();
      return;
    }
    router.replace("/(tabs)");
  };

  const buildTSRange = (start: Date, end: Date) => {
    const s = `${pad(start.getHours())}:${pad(start.getMinutes())}:00`;
    const e = `${pad(end.getHours())}:${pad(end.getMinutes())}:00`;
    return `["${s}","${e}")`;
  };

  // After successful meeting add, optionally mark suggestion consumed (if suggestionIdState present)
  async function markSuggestionConsumed(sugId?: string) {
    if (!sugId) return;
    try {
      const path = `suggestions/consume?suggestion_id=${encodeURIComponent(sugId)}`;
      await patch(path, undefined as unknown as any);
    } catch (err) {
      console.warn("Failed to mark suggestion consumed:", err);
    }
  }

  const handleSave = async () => {
    if (!isLoaded) {
      Alert.alert("Please wait", "Authentication still loading.");
      return;
    }

    if (!canSubmit) {
      Alert.alert("Missing Info", `Please fill Customer, Date and choose a Plan Mode.`);
      return;
    }

    const dateFormat = /^\d{2}-\d{2}-\d{4}$/;
    if (!dateFormat.test(date)) {
      Alert.alert("Invalid Date", "Use DD-MM-YYYY (e.g., 15-10-2025).");
      return;
    }

    if (endTimeObj.getTime() < startTimeObj.getTime()) {
      Alert.alert("Invalid Time", "End time cannot be earlier than start time.");
      return;
    }

    const selectedPlanMode = PLAN_MODE_MAPPING[planMode] ?? null;
    if (!selectedPlanMode) {
      Alert.alert("Invalid Plan Mode", "Select a valid plan mode.");
      return;
    }

    setLoading(true);

    try {
      const timeRange = buildTSRange(startTimeObj, endTimeObj);
      const aiGeneratedValue = aiGeneratedState ? "true" : "false";

      const qsParts = [
        `customer=${encodeURIComponent(customer)}`,
        `date=${encodeURIComponent(date)}`,
        `plan_mode=${encodeURIComponent(String(selectedPlanMode))}`,
        `time=${encodeURIComponent(timeRange)}`,
        `ai_generated=${encodeURIComponent(aiGeneratedValue)}`,
      ];
      const qs = qsParts.join("&");
      const path = `/calendar/add-meeting?${qs}`;

      const resp = await post(path);

      if (resp?.success) {
        const details = resp?.data?.details;
        const planId = Array.isArray(details) && details[0]?.post_plan_id ? details[0].post_plan_id : null;

        // mark suggestion consumed if present
        if (suggestionIdState) {
          await markSuggestionConsumed(suggestionIdState);
        }

        Alert.alert("✅ Saved", planId ? `Meeting added (${planId})` : "Meeting added to calendar.");

        // navigate back and clear form (replace clears this instance)
        router.replace("/(tabs)");
      } else {
        const msg = resp?.error_message || JSON.stringify(resp?.data) || "Failed to add meeting";
        Alert.alert("Error", msg);
      }
    } catch (e: any) {
      console.error("Add meeting error:", e);
      Alert.alert("Error", e?.response?.data?.error_message || e?.message || "Failed to call add-meeting API.");
    } finally {
      setLoading(false);
    }
  };

  const togglePlanOptions = () => setShowPlanOptions((s) => !s);
  const selectPlanMode = (m: string) => {
    setPlanMode(m);
    setShowPlanOptions(false);
  };

  const timeToString = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

  return (
    <ImageBackground source={background} style={styles.bg}>
  <SafeAreaView style={styles.safeArea}>

      <Stack.Screen
        options={{
          title: "Add Pre-Plan Meeting",
          headerStyle: { backgroundColor: "#15314a" },
          headerTintColor: "#fff",
          headerTitleStyle: { fontWeight: "bold" },
          headerLeft: () => (
            <Pressable
              onPress={handleBack}
              style={{ paddingHorizontal: 14, paddingVertical: 8 }}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Text style={{ color: "#fff", fontSize: 18 }}>←</Text>
            </Pressable>
          ),
        }}
      />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.infoCard}>
            <Pressable
              onPress={() => router.replace("/(tabs)")}
              style={styles.backButton}
              hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Text style={styles.backArrow}>←</Text>
            </Pressable>

            <Text style={styles.cardTitle}>Add Meeting (Pre-plan)</Text>

            <Text style={styles.label}>Customer *</Text>
            <TextInput
              style={styles.input}
              value={customer}
              onChangeText={setCustomer}
              placeholder="Customer name"
              returnKeyType="next"
            />

            <Text style={styles.label}>Date (DD-MM-YYYY) *</Text>

            <Pressable onPress={() => setShowPicker(true)} style={styles.dateInput}>
              <Text style={styles.dateInputText}>{date}</Text>
              <Text style={styles.calendarEmoji}></Text>
            </Pressable>

            {showPicker && (
              <DateTimePicker
                value={dateObj}
                mode="date"
                display={Platform.OS === "ios" ? "spinner" : "default"}
                onChange={onSelectDate}
              />
            )}

            <Text style={styles.label}>Start Time *</Text>
            <Pressable onPress={() => setShowStartPicker(true)} style={styles.dateInput}>
              <Text style={styles.dateInputText}>{timeToString(startTimeObj)}</Text>
              <Text style={styles.calendarEmoji}></Text>
            </Pressable>

            {showStartPicker && (
              <DateTimePicker
                value={startTimeObj}
                mode="time"
                display={Platform.OS === "ios" ? "spinner" : "default"}
                onChange={onStartTimeChange}
                minuteInterval={1}
              />
            )}

            <Text style={styles.label}>End Time *</Text>
            <Pressable onPress={() => setShowEndPicker(true)} style={styles.dateInput}>
              <Text style={styles.dateInputText}>{timeToString(endTimeObj)}</Text>
              <Text style={styles.calendarEmoji}></Text>
            </Pressable>

            {showEndPicker && (
              <DateTimePicker
                value={endTimeObj}
                mode="time"
                display={Platform.OS === "ios" ? "spinner" : "default"}
                onChange={onEndTimeChange}
                minuteInterval={1}
              />
            )}

            <Text style={styles.label}>Plan Mode *</Text>

            <View>
              <Pressable onPress={togglePlanOptions} style={[styles.input, styles.planSelect]}>
                <Text style={{ color: planMode ? "#15314a" : "#8aa0b8" }}>{planMode || "Choose plan mode"}</Text>
                <Text style={{ color: "#15314a", fontWeight: "700" }}>{showPlanOptions ? "▲" : "▼"}</Text>
              </Pressable>

              {showPlanOptions && (
                <View style={styles.planOptions}>
                  {PLAN_MODES.map((m) => (
                    <TouchableOpacity
                      key={m}
                      onPress={() => selectPlanMode(m)}
                      style={[styles.planOptionItem, planMode === m && styles.planOptionSelected]}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.planOptionText, planMode === m && { fontWeight: "800" }]}>{m}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>

            <Text style={[styles.label, { marginTop: 12 }]}>Notes / Description (optional)</Text>
            <TextInput
              style={[styles.reviewInput, { minHeight: 100 }]}
              multiline
              placeholder="Optional notes"
              value={review}
              onChangeText={setReview}
              textAlignVertical="top"
            />
          </View>

          <View style={{ alignItems: "center", marginTop: 18 }}>
            <Pressable
              onPress={handleSave}
              style={[styles.saveButton, (!canSubmit || loading) && styles.buttonDisabled]}
              disabled={!canSubmit || loading}
            >
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>Add Meeting</Text>}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView></ImageBackground>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "transparent" },
  scrollContent: { flexGrow: 1, paddingBottom: 20 },

  infoCard: {
    backgroundColor: "rgba(255,255,255,0.92)",
    marginHorizontal: 15,
    borderRadius: 15,
    padding: 20,
    marginTop: 20,
    elevation: 5,
  },
  backButton: { position: "absolute", top: 15, left: 15 },
  backArrow: { color: "#15314a", fontSize: 24, fontWeight: "bold" },
  bg: {
  flex: 1,
},

  cardTitle: {
    textAlign: "center",
    fontSize: 20,
    fontWeight: "700",
    color: "#15314a",
    marginBottom: 20,
  },

  label: { fontSize: 13, color: "#666", marginBottom: 6, marginTop: 12 },
  input: {
    height: 45,
    backgroundColor: "#f2f6ff",
    borderRadius: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "#cfdafb",
    color: "#15314a",
    justifyContent: "center",
  },

  planSelect: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  planOptions: {
    marginTop: 6,
    borderWidth: 1,
    borderColor: "#e6edf6",
    borderRadius: 8,
    backgroundColor: "#fff",
    overflow: "hidden",
  },
  planOptionItem: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f7fb",
  },
  planOptionSelected: {
    backgroundColor: "#eef6ff",
  },
  planOptionText: {
    color: "#15314a",
  },

  dateInput: {
    height: 45,
    backgroundColor: "#f2f6ff",
    borderRadius: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "#cfdafb",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dateInputText: { color: "#15314a", fontSize: 15 },
  calendarEmoji: { fontSize: 18 },

  reviewInput: {
    minHeight: 80,
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 12,
    fontSize: 15,
    borderWidth: 1,
    borderColor: "#ccc",
    color: "#15314a",
  },

  saveButton: {
    backgroundColor: "#0D47A1",
    paddingVertical: 14,
    paddingHorizontal: 50,
    borderRadius: 25,
  },
  buttonDisabled: { opacity: 0.6 },
  saveText: { color: "#fff", fontSize: 17, fontWeight: "700" },
});
