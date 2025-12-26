// app/post-sales-entry-screen.tsx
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
  View,
} from "react-native";
import { useAuthApi } from "../hooks/authApi";
const BACKGROUND = require("../../assets/images/background.png");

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

export default function PostSalesEntryScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<Record<string, string>>();
  const { post, isLoaded } = useAuthApi();

  // Route params (strings). meeting may be encoded JSON.
  const paramCustomer = params.customer ?? "";
  const paramDate = params.date ?? "";
  const paramPlanMode = params.plan_mode ?? "";
  const paramPlanTime = params.plan_time ?? "";
  const paramCallStatus = params.callstatus ?? "";
  const paramPostPlanId = params.post_plan_id ?? "";
  const paramCustomerId = params.customer_id ?? "";
  const paramNotes = params.notes ?? "";
  const encodedMeeting = params.meeting ?? "";

  // parse meeting object if provided
  const parsedMeeting = useMemo(() => {
    if (!encodedMeeting) return null;
    try {
      return JSON.parse(decodeURIComponent(encodedMeeting));
    } catch {
      return null;
    }
  }, [encodedMeeting]);

  // initial date for main "date" field
  const initialDateObj = parseDDMMYYYY(paramDate) ?? new Date();
  const [customer, setCustomer] = useState<string>(paramCustomer);
  const [planMode, setPlanMode] = useState<string>(paramPlanMode);
  const [review, setReview] = useState<string>(paramNotes || "");

  const [dateObj, setDateObj] = useState<Date>(initialDateObj);
  const [date, setDate] = useState<string>(paramDate || formatDateDDMMYYYY(initialDateObj));
  const [showPicker, setShowPicker] = useState(false);

  // additional fields
  // postPlanId is read-only to user (prefilled)
  const [postPlanId] = useState<string>(
    paramPostPlanId || (parsedMeeting ? (parsedMeeting as any).post_plan_id ?? "" : "")
  );

  const [objective, setObjective] = useState<string>("");
  // next_call_date becomes a date picker (optional)
  const [nextCallDate, setNextCallDate] = useState<string>(
    parsedMeeting && (parsedMeeting as any).next_call_date ? (parsedMeeting as any).next_call_date : ""
  );
  const [nextCallDateObj, setNextCallDateObj] = useState<Date | null>(
    parseDDMMYYYY(nextCallDate) ?? null
  );
  const [showNextCallPicker, setShowNextCallPicker] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    // Prefill objective if present in meeting
    if (parsedMeeting && (parsedMeeting as any).objective) {
      setObjective((parsedMeeting as any).objective);
    }
  }, [parsedMeeting]);

  // Validation: only objective required (post_plan_id not mandatory now)
  const canSubmit = useMemo(() => {
    return objective.trim() !== "";
  }, [objective]);

  const onSelectDate = (_event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === "android") setShowPicker(false);
    if (selected) {
      setDateObj(selected);
      setDate(formatDateDDMMYYYY(selected));
    }
  };

  const onSelectNextCallDate = (_event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === "android") setShowNextCallPicker(false);
    if (selected) {
      setNextCallDateObj(selected);
      setNextCallDate(formatDateDDMMYYYY(selected));
    }
  };

  const clearNextCallDate = () => {
    setNextCallDate("");
    setNextCallDateObj(null);
  };

  const handleSave = async () => {
    if (!isLoaded) {
      Alert.alert("Please wait", "Authentication still loading.");
      return;
    }
    if (!canSubmit) {
      Alert.alert("Missing Info", "Objective is required.");
      return;
    }

    setLoading(true);
    try {
      // Build query string; include optional fields only when present.
      const qsParts: string[] = [];

      if (postPlanId) qsParts.push(`post_plan_id=${encodeURIComponent(postPlanId)}`);
      qsParts.push(`description=${encodeURIComponent(review)}`);
      qsParts.push(`objective=${encodeURIComponent(objective)}`);
      if (nextCallDate) qsParts.push(`next_call_date=${encodeURIComponent(nextCallDate)}`);
      if (customer) qsParts.push(`customer=${encodeURIComponent(customer)}`);
      if (date) qsParts.push(`date=${encodeURIComponent(date)}`);
      if (planMode) qsParts.push(`plan_mode=${encodeURIComponent(planMode)}`);
      if (paramPlanTime) qsParts.push(`plan_time=${encodeURIComponent(paramPlanTime)}`);

      const qs = qsParts.join("&");
      const path = `/calendar/post-meeting?${qs}`;

      await post(path);

      Alert.alert("✅ Saved", "Post-call entry saved.");
      router.replace("/(tabs)");
    } catch (e: any) {
      console.error("Post meeting save error:", e);
      const msg = e?.response?.data?.error_message || e?.message || "Failed to save post-call entry.";
      Alert.alert("Error", msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ImageBackground source={BACKGROUND} style={{ flex: 1 }} resizeMode="cover">
    <SafeAreaView style={[styles.safeArea, { backgroundColor: "transparent" }]}>
      <Stack.Screen
        options={{
          title: "Post-Meeting Entry",
          headerStyle: { backgroundColor: "#15314a" },
          headerTintColor: "#fff",
          headerTitleStyle: { fontWeight: "bold" },
        }}
      />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.infoCard}>
            <Pressable onPress={() => router.replace("/(tabs)/prePlanCalander")} style={styles.backButton}>
              <Text style={styles.backArrow}>←</Text>
            </Pressable>

            <Text style={styles.cardTitle}>Post-call Entry</Text>

            <Text style={styles.label}>Customer</Text>
            <TextInput style={styles.input} value={customer} onChangeText={setCustomer} placeholder="Customer name" />

            <Text style={styles.label}>Date (DD-MM-YYYY)</Text>
            <Pressable onPress={() => setShowPicker(true)} style={styles.dateInput}>
              <Text style={styles.dateInputText}>{date}</Text>
              <Text style={styles.calendarEmoji}></Text>
            </Pressable>
            {showPicker && (
              <DateTimePicker value={dateObj} mode="date" display={Platform.OS === "ios" ? "spinner" : "default"} onChange={onSelectDate} />
            )}

            <Text style={styles.label}>Plan Mode</Text>
            <TextInput style={styles.input} value={planMode} onChangeText={setPlanMode} placeholder="Plan mode" />

            <Text style={styles.label}>Post Plan ID (read-only)</Text>
            <View style={[styles.input, styles.readonlyInput]}>
              <Text selectable>{postPlanId || "—"}</Text>
            </View>

            <Text style={styles.label}>Objective *</Text>
            <TextInput style={styles.input} value={objective} onChangeText={setObjective} placeholder="Objective" />

            <Text style={styles.label}>Next Call Date (optional)</Text>
            <Pressable onPress={() => setShowNextCallPicker(true)} style={styles.dateInput}>
              <Text style={styles.dateInputText}>{nextCallDate || "Tap to pick a date (optional)"}</Text>
              <Text style={styles.calendarEmoji}>📅</Text>
            </Pressable>
            {showNextCallPicker && (
              <DateTimePicker
                value={nextCallDateObj ?? new Date()}
                mode="date"
                display={Platform.OS === "ios" ? "spinner" : "default"}
                onChange={onSelectNextCallDate}
              />
            )}
            {nextCallDate ? (
              <Pressable onPress={clearNextCallDate} style={{ marginTop: 6 }}>
                <Text style={{ color: "#1E4DB3" }}>Clear next call date</Text>
              </Pressable>
            ) : null}

            <Text style={[styles.label, { marginTop: 12 }]}>Description (review / notes)</Text>
            <TextInput
              style={[styles.reviewInput, { minHeight: 120 }]}
              multiline
              placeholder="Describe the meeting and outcomes..."
              value={review}
              onChangeText={setReview}
              textAlignVertical="top"
            />
             <View style={{ alignItems: "center", marginTop: 18 }}>
            <Pressable
              onPress={handleSave}
              style={[styles.saveButton, (!canSubmit || loading) && styles.buttonDisabled]}
              disabled={!canSubmit || loading}
            >
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>Save Post-call</Text>}
            </Pressable>
          </View>
          </View>

          
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, },
  scrollContent: { flexGrow: 1, paddingBottom: 150 },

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

  readonlyInput: {
    backgroundColor: "#f4f7fb",
    paddingVertical: 10,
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
  buttonDisabled: { backgroundColor: "#0D47A1", },
  saveText: { color: "#fff", fontSize: 17, fontWeight: "700" },
});
