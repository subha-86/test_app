// app/post-sales-entry-screen.tsx

import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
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
  "Business Entertainment",
  "Business Courtesy",
  "Direct Meet",
  "Phone",
] as const;
type PlanMode = (typeof PLAN_MODES)[number];

// map UI label -> API slug
const PLAN_MODE_SLUG: Record<PlanMode, string> = {
  "Business Entertainment": "business_entertainment",
  "Business Courtesy": "business_courtesy",
  "Direct Meet": "direct",
  "Phone": "phone",
};

export default function PostSalesEntryScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ customer?: string; date?: string; plan_mode?: string }>();
  // NOTE: we need `get` for the /calendar/add-meeting GET request
  const { get, isLoaded } = useAuthApi();

  // --- Patch initial values from params safely ---
  const initialCustomer = typeof params.customer === "string" ? params.customer : "";
  const initialPlanModeRaw = typeof params.plan_mode === "string" ? params.plan_mode : "";
  const initialPlanMode = PLAN_MODES.includes(initialPlanModeRaw as PlanMode) ? (initialPlanModeRaw as PlanMode) : "";
  const initialDateObj = parseDDMMYYYY(params.date ?? "") ?? new Date();
  const initialDate = formatDateDDMMYYYY(initialDateObj);

  // State (prefilled if params present)
  const [customer, setCustomer] = useState<string>(initialCustomer);
  const [planMode, setPlanMode] = useState<string>(initialPlanMode);
  const [showPlanOptions, setShowPlanOptions] = useState<boolean>(false);
  const [review, setReview] = useState<string>("");

  // Optional time string (e.g., "10:30 am")
  const [timeStr, setTimeStr] = useState<string>("");

  const [dateObj, setDateObj] = useState<Date>(initialDateObj);
  const [date, setDate] = useState<string>(initialDate);
  const [showPicker, setShowPicker] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(false);

  // canSubmit requires planMode to be one of the allowed values (UI) and customer/date present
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

  // Robust back handler: tries router.back(), then safe fallback
  const handleBack = () => {
    if (router?.canGoBack && router.canGoBack()) {
      router.back();
      return;
    }
    router.replace("/(tabs)");
  };

  // Build date param the API expects: "DD-MM-YYYY" or "DD-MM-YYYY , 10:30 am"
  const buildDateParam = (d: string, t?: string) => {
    if (!t || !t.trim()) return d;
    // normalize spacing around comma to match example (space, comma, space)
    return `${d} , ${t.trim()}`;
  };

  const handleSave = async () => {
    if (!isLoaded) {
      Alert.alert("Please wait", "Authentication still loading.");
      return;
    }

    if (!canSubmit) {
      Alert.alert("Missing Info", `Please fill Customer, Date and choose a Plan Mode.`);
      return;
    }

    // validate date format basic check
    const dateFormat = /^\d{2}-\d{2}-\d{4}$/;
    if (!dateFormat.test(date)) {
      Alert.alert("Invalid Date", "Use DD-MM-YYYY (e.g., 15-10-2025).");
      return;
    }

    // Map plan mode to API slug
    const selectedPlanMode = (planMode as PlanMode);
    const planModeSlug = PLAN_MODE_SLUG[selectedPlanMode] ?? selectedPlanMode.toLowerCase();

    setLoading(true);

    try {
      const dateParam = buildDateParam(date, timeStr);

      // Build query exactly like example: customer, date (may include time), plan_mode, ai_generated=false
      const qs = [
        `customer=${encodeURIComponent(customer)}`,
        `date=${encodeURIComponent(dateParam)}`,
        `plan_mode=${encodeURIComponent(planModeSlug)}`,
        `ai_generated=false`,
      ].join("&");

      const path = `/calendar/add-meeting?${qs}`;

      // Use GET as per your example
      const resp = await get(path);

      // If API returns success flag, show success; otherwise show error
      if (resp?.success) {
        Alert.alert("✅ Saved", "Meeting added to pre-plan calendar.");
        // navigate back to calendar / tabs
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

  return (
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
          {/* Card */}
          <View style={styles.infoCard}>
            <Pressable
              onPress={handleBack}
              style={styles.backButton}
              hitSlop={{ top: 18, bottom: 18, left: 18, right: 18 }}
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
              <Text style={styles.calendarEmoji}>📅</Text>
            </Pressable>

            {showPicker && (
              <DateTimePicker
                value={dateObj}
                mode="date"
                display={Platform.OS === "ios" ? "spinner" : "default"}
                onChange={onSelectDate}
              />
            )}

            <Text style={styles.label}>Time (optional)</Text>
            <TextInput
              style={styles.input}
              value={timeStr}
              onChangeText={setTimeStr}
              placeholder="e.g., 10:30 am (optional)"
            />

            <Text style={styles.label}>Plan Mode *</Text>

            {/* Plan mode dropdown */}
            <View>
              <Pressable onPress={togglePlanOptions} style={[styles.input, styles.planSelect]}>
                <Text style={{ color: planMode ? "#15314a" : "#8aa0b8" }}>
                  {planMode || "Choose plan mode"}
                </Text>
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#15314a" },
  scrollContent: { flexGrow: 1, paddingBottom: 20 },

  infoCard: {
    backgroundColor: "#fff",
    marginHorizontal: 15,
    borderRadius: 15,
    padding: 20,
    marginTop: 20,
    elevation: 5,
  },
  backButton: { position: "absolute", top: 15, left: 15 },
  backArrow: { color: "#15314a", fontSize: 24, fontWeight: "bold" },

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
