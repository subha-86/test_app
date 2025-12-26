import { Ionicons } from "@expo/vector-icons";
import { Picker } from "@react-native-picker/picker";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
    ActivityIndicator,
    Alert,
    ImageBackground,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { useAuthApi } from "../hooks/authApi";

const background = require("../../assets/images/background.png");

/* ===== BACKEND PLAN MODE MAP ===== */
const PLAN_MODE_MAPPING: Record<string, number> = {
  Online: 1,
  "Direct Meet": 2,
  Phone: 3,
  "Business Courtesy": 4,
  "Business Entertainment": 5,
};

export default function PrePlanScreen() {
  const router = useRouter();
  const { post } = useAuthApi();

  /* ===== FORM STATE ===== */
  const [customer, setCustomer] = useState(
    "ALEXANDER GLOBAL LOGISTICS DWC LLC,"
  );
  const [date, setDate] = useState("17-12-2025"); // DD-MM-YYYY
  const [startTime, setStartTime] = useState("10:30");
  const [endTime, setEndTime] = useState("11:30");
  const [planMode, setPlanMode] = useState("Direct Meet");
  const [submitting, setSubmitting] = useState(false);

  /* ===== SUBMIT ===== */
  async function handleAddMeeting() {
    if (!customer || !date || !startTime || !endTime || !planMode) {
      Alert.alert("Missing fields", "Please fill all required fields");
      return;
    }

    // Convert DD-MM-YYYY → year, month, day
    const parts = date.split("-");
    if (parts.length !== 3) {
      Alert.alert("Invalid date", "Use DD-MM-YYYY");
      return;
    }

    const [day, month, year] = parts;

    const planModeInt = PLAN_MODE_MAPPING[planMode];
    const timeRange = `["${startTime}:00","${endTime}:00")`;

    // QUERY PARAMS ONLY — BACKEND EXPECTATION
    const query = new URLSearchParams({
      customer: customer.trim(),
      year,
      month,
      day,
      plan_mode: String(planModeInt),
      time: timeRange,
      ai_generated: "true",
    }).toString();

    console.log("📤 POST /calendar/add-meeting?" + query);

    try {
      setSubmitting(true);

      // IMPORTANT: empty body, params in URL
      await post(`calendar/add-meeting?${query}`, {});

      Alert.alert("Success", "Meeting added successfully", [
        { text: "OK", onPress: () => router.replace("/(tabs)") },
      ]);
    } catch (err: any) {
      console.error("❌ Add meeting failed →", err?.response?.data || err);
      Alert.alert(
        "Error",
        "Backend rejected the request. Check date / time format."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ImageBackground source={background} style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* HEADER */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.replace("/(tabs)")}>
            <Ionicons name="arrow-back" size={24} color="#1B2A3A" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Add Meeting (Pre-plan)</Text>
        </View>

        {/* FORM CARD */}
        <View style={styles.card}>
          <Field label="Customer *">
            <TextInput
              value={customer}
              onChangeText={setCustomer}
              style={styles.input}
            />
          </Field>

          <Field label="Date (DD-MM-YYYY) *">
            <TextInput
              value={date}
              onChangeText={setDate}
              style={styles.input}
              placeholder="DD-MM-YYYY"
            />
          </Field>

          <Field label="Start Time *">
            <TextInput
              value={startTime}
              onChangeText={setStartTime}
              style={styles.input}
              placeholder="HH:MM"
            />
          </Field>

          <Field label="End Time *">
            <TextInput
              value={endTime}
              onChangeText={setEndTime}
              style={styles.input}
              placeholder="HH:MM"
            />
          </Field>

          <Field label="Plan Mode *">
            <View style={styles.pickerWrap}>
              <Picker
                selectedValue={planMode}
                onValueChange={(v) => setPlanMode(v)}
              >
                {Object.keys(PLAN_MODE_MAPPING).map((mode) => (
                  <Picker.Item key={mode} label={mode} value={mode} />
                ))}
              </Picker>
            </View>
          </Field>

          {/* SUBMIT BUTTON */}
          <TouchableOpacity
            style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
            onPress={handleAddMeeting}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitTxt}>Add Meeting</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </ImageBackground>
  );
}

/* ===== FIELD WRAPPER ===== */
function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

/* ===== STYLES ===== */
const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 40 },

  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#1B2A3A",
  },

  card: {
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 16,
  },

  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#6B7280",
    marginBottom: 6,
  },

  input: {
    backgroundColor: "#F4F7FC",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: "#1B2A3A",
  },

  pickerWrap: {
    backgroundColor: "#F4F7FC",
    borderRadius: 12,
  },

  submitBtn: {
    backgroundColor: "#1E4DB3",
    marginTop: 24,
    paddingVertical: 16,
    borderRadius: 28,
    alignItems: "center",
  },

  submitTxt: {
    color: "#fff",
    fontSize: 17,
    fontWeight: "800",
  },
});
