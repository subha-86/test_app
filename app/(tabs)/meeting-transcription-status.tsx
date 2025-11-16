// app/meeting-transcription-status.tsx
import { MaterialIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuthApi } from "../hooks/authApi";

const LOGO = require("../../assets/images/logo.png");

// ===== Types =====
type ApiResponseShape = {
  session_id: string | null;
  data:
    | {
        job_id?: string;
        status?: string | null; // "pending" | "in_progress" | "completed" | "failed" | etc
        progress?: number | string | null; // 0..100 (may be string)
        error?: any;
        error_message?: string | null;
        result?: any; // payload on completion
        created_at?: string;
        started_at?: string;
        completed_at?: string;
      }
    | null;
  success: boolean;
  execution_time?: number;
  error_message?: string | null;
};

// ===== Mock result (fallback) =====
const MOCK_RESULT_DATA = {
  meeting_title: "MEETING ROOM AUDIO EXPERIENCE DISCUSSION",
  purpose: "Discuss the elements of an ultimate meeting room audio experience.",
  attendees: [
    { name: "Nairi Hollingsworth" },
    { name: "Unknown Speaker" },
    { name: "Justin Watts" },
    { name: "Jody McClain" },
    { name: "Jeremy Call" },
  ],
  summary_text:
    "The meeting centered around defining the ultimate meeting room audio experience. Participants emphasized frictionless engagement, crystal clear audio, and equitable participation. The system should be unobtrusive and ensure every participant feels equally involved.",
};

// Toggle local mock polling easily (no backend required)
const USE_MOCK = false;

// ===== Helpers (normalize & checks) =====
const getProgress = (p: any): number | null => {
  const n = Number(p);
  if (Number.isNaN(n)) return null;
  return Math.max(0, Math.min(100, n));
};

const getStatus = (s: any): string | null => {
  if (s == null) return null;
  const v = String(s).toLowerCase();
  return v || null;
};

const isDone = (status: string | null, progress: number | null) =>
  (progress != null && progress >= 100) ||
  (status != null && ["completed", "complete", "done"].includes(status));

// 🔴 NEW: consider a set of “failed-like” terminal states
const isFailed = (status: string | null) =>
  status != null &&
  ["failed", "error", "cancelled", "canceled", "aborted", "timeout"].includes(status);

/**
 * Map your API format to the simple view model the CompletedResultView expects:
 * { meeting_title, purpose, attendees: [{name}], summary_text }
 */
const extractResultForView = (apiData: any): {
  meeting_title?: string;
  purpose?: string;
  attendees?: Array<{ name: string; role?: string }>;
  summary_text?: string;
} => {
  const rawTranscription: string | undefined =
    apiData?.result?.raw_transcription ?? apiData?.raw_transcription;

  const ma = apiData?.result?.formatted?.meeting_analysis;
  const title =
    ma?.metadata?.meeting_title ??
    apiData?.result?.formatted?.meeting_title ??
    undefined;

  const purpose =
    ma?.meeting_minutes?.purpose ?? apiData?.result?.purpose ?? undefined;

  const attendees =
    ma?.meeting_minutes?.attendees ?? apiData?.result?.attendees ?? undefined;

  const summary =
    ma?.meeting_summary?.executive_summary ??
    ma?.meeting_summary ??
    apiData?.result?.meeting_summary ??
    undefined;

  return {
    meeting_title: title ?? "Meeting Summary",
    purpose: purpose ?? "—",
    attendees: Array.isArray(attendees) ? attendees : [],
    summary_text: summary ?? rawTranscription ?? "No summary available.",
  };
};

// ===== Completed View (safe/defensive) =====
const CompletedResultView = ({
  resultData,
  router,
}: {
  resultData: any; // normalize internally
  router: ReturnType<typeof useRouter>;
}) => {
  // normalize attendees to string[]
  const normalizeAttendees = (raw: any): string[] => {
    if (!raw) return [];
    if (Array.isArray(raw)) {
      return raw
        .map((x) => {
          if (!x) return null;
          if (typeof x === "string") return x;
          if (typeof x === "object") return x.name || x.fullName || x.speaker || null;
          return null;
        })
        .filter(Boolean) as string[];
    }
    if (typeof raw === "object") {
      return Object.values(raw)
        .map((x: any) => (typeof x === "string" ? x : x?.name || x?.fullName || x?.speaker))
        .filter(Boolean) as string[];
    }
    return [];
  };

  const title: string =
    (resultData?.meeting_title ||
      resultData?.title ||
      resultData?.meetingTitle ||
      "Meeting Summary") as string;

  const purpose: string =
    (resultData?.purpose || resultData?.objective || resultData?.goal || "—") as string;

  const summaryText: string =
    (resultData?.summary_text ||
      resultData?.summary ||
      resultData?.meeting_summary ||
      "No summary available.") as string;

  const attendeeNames = normalizeAttendees(resultData?.attendees);

  const formatAttendees = () => {
    if (!attendeeNames.length) {
      return <Text style={resultStyles.sectionContent}>No attendees listed.</Text>;
    }
    const half = Math.ceil(attendeeNames.length / 2);
    const col1 = attendeeNames.slice(0, half);
    const col2 = attendeeNames.slice(half);
    return (
      <View style={resultStyles.attendeesRow}>
        <View style={resultStyles.attendeesColumn}>
          {col1.map((name, index) => (
            <Text key={`a1-${index}`} style={resultStyles.attendeeName}>
              • {name}
            </Text>
          ))}
        </View>
        <View style={resultStyles.attendeesColumn}>
          {col2.map((name, index) => (
            <Text key={`a2-${index}`} style={resultStyles.attendeeName}>
              • {name}
            </Text>
          ))}
        </View>
      </View>
    );
  };

  return (
    <ScrollView style={resultStyles.scrollContainer} contentContainerStyle={resultStyles.scrollContent}>
      <View style={resultStyles.resultCard}>
        <TouchableOpacity onPress={() => router.back()} style={resultStyles.backButton}>
          <MaterialIcons name="arrow-back" size={24} color="#15314a" />
        </TouchableOpacity>

        <View style={resultStyles.titleContainer}>
          <Text style={resultStyles.crown}>👑</Text>
          <Text style={resultStyles.meetingTitle}>{title}</Text>
          <Text style={resultStyles.crown}>👑</Text>
          <View style={resultStyles.editPill}>
            <Text style={resultStyles.editPillText}>E</Text>
          </View>
        </View>

        <Text style={resultStyles.sectionHeader}>Purpose</Text>
        <Text style={resultStyles.sectionContent}>{purpose}</Text>

        <Text style={resultStyles.sectionHeader}>Attendees</Text>
        {formatAttendees()}

        <Text style={resultStyles.sectionHeader}>Meeting Summary</Text>
        <Text style={resultStyles.sectionContent}>{summaryText}</Text>
      </View>

      <View style={resultStyles.actionButtonGrid}>
        <TouchableOpacity style={resultStyles.actionPill}>
          <Text style={resultStyles.actionPillIcon}>{"\u2B2D"}</Text>
          <Text style={resultStyles.actionPillText}>Detailed discussion</Text>
        </TouchableOpacity>
        <TouchableOpacity style={resultStyles.actionPill}>
          <Text style={resultStyles.actionPillIcon}>{"\u2B2D"}</Text>
          <Text style={resultStyles.actionPillText}>analysis</Text>
        </TouchableOpacity>
        <TouchableOpacity style={resultStyles.actionPill}>
          <Text style={resultStyles.actionPillIcon}>{"\u2B2D"}</Text>
          <Text style={resultStyles.actionPillText}>Transcription</Text>
        </TouchableOpacity>
        <TouchableOpacity style={resultStyles.actionPill}>
          <Text style={resultStyles.actionPillIcon}>{"\u2B2D"}</Text>
          <Text style={resultStyles.actionPillText}>engagement</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

// ===== Main Screen =====
export default function MeetingTranscriptionStatusScreen() {
  const { get, isLoaded, isSignedIn } = useAuthApi();
  const router = useRouter();
  const params = useLocalSearchParams<{ jobId?: string }>();

  const jobIdFromRoute = params?.jobId ?? null;

  const [jobId, setJobId] = useState<string | null>(jobIdFromRoute);
  const [polling, setPolling] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [lastData, setLastData] = useState<any | null>(null);
  const [resultForView, setResultForView] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);

  // cleanup
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  // sync job id from route
  useEffect(() => {
    if (jobIdFromRoute) {
      setJobId(jobIdFromRoute);
      setError(null);
    }
  }, [jobIdFromRoute]);

  // single fetch
  const fetchStatusOnce = useCallback(
    async (jid: string): Promise<ApiResponseShape | null> => {
      if (USE_MOCK) {
        const next = Math.min(100, (progress ?? 0) + 25);
        await new Promise((r) => setTimeout(r, 300));
        return {
          success: true,
          session_id: jid,
          data: {
            status: next >= 100 ? "completed" : "in_progress",
            progress: next,
            result: next >= 100 ? { formatted: { meeting_analysis: {} } } : undefined,
          },
        };
      }
      const path = `meeting_transcription/status/${encodeURIComponent(jid)}`;
      const resp = (await get(path)) as ApiResponseShape;
      return resp ?? null;
    },
    [get, progress]
  );

  // process & normalize response (and map result into view model)
  const processResponse = useCallback((resp: ApiResponseShape | null) => {
    if (!resp) {
      setError("Empty response from server.");
      setStatus(null);
      setProgress(null);
      setLastData(null);
      setResultForView(null);
      return;
    }
    const d = resp.data ?? null;
    const statusFromResp = getStatus(d?.status);
    const prog = getProgress(d?.progress);

    setStatus(statusFromResp);
    setProgress(prog);
    setLastData(d);
    setError(null);

    // Build the view model if result is present
    if (d && d.result) {
      const mapped = extractResultForView(d);
      setResultForView(mapped);
    }
  }, []);

  const stopPolling = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setPolling(false);
  }, []);

  const runOnce = useCallback(
    async (jid: string) => {
      try {
        const resp = await fetchStatusOnce(jid);
        if (!isMountedRef.current) return;

        processResponse(resp);

        const d = resp?.data ?? null;
        const prog = getProgress(d?.progress);
        const stat = getStatus(d?.status);

        // ✅ Stop when complete
        if (isDone(stat, prog)) {
          stopPolling();
          return;
        }

        // ✅ Stop when failed
        if (isFailed(stat)) {
          stopPolling();
          setStatus(stat);
          setError(d?.error_message ?? "Transcription failed on the server.");
          Alert.alert("Job Failed", d?.error_message ?? "Transcription failed on the server.");
          return;
        }

        // schedule next in 5s
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
          timerRef.current = null;
          runOnce(jid);
        }, 5000);
      } catch (e: any) {
        if (!isMountedRef.current) return;
        setError(e?.message ?? "Network error while polling.");
        stopPolling();
      }
    },
    [fetchStatusOnce, processResponse, stopPolling]
  );

  const startPolling = useCallback(
    (jid: string) => {
      if (!jid) return setError("Missing job id.");
      if (!isLoaded || !isSignedIn) return setError("Authentication not ready or signed out.");

      // don't start if already completed or failed
      if (isDone(status, progress) || isFailed(status)) return;

      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setPolling(true);
      setError(null);

      // immediate run, then self-schedule every 5s inside runOnce
      runOnce(jid);
    },
    [isLoaded, isSignedIn, status, progress, runOnce]
  );

  // Auto-start when jobId is present; guard against restarting after completion
  useEffect(() => {
    if (jobId && !polling && isLoaded && isSignedIn && !isDone(status, progress) && !isFailed(status)) {
      startPolling(jobId);
    }
  }, [jobId, polling, isLoaded, isSignedIn, status, progress, startPolling]);

  // final flags and result data
  const completed = isDone(status, progress);
  // If API result already mapped, prefer it; else fallback to mock (for UI safety)
  const safeResult =
    resultForView ?? extractResultForView(lastData ?? {}) ?? MOCK_RESULT_DATA;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Image source={LOGO} style={styles.logo} />
        <Text style={styles.headerTitle}>Meeting recording</Text>
      </View>

      {completed ? (
        <CompletedResultView resultData={safeResult} router={router} />
      ) : (
        <View style={styles.container}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Job ID</Text>
              <Text style={styles.jobIdText}>{jobId ?? "—"}</Text>
            </View>

            <View style={styles.controls}>
              <TouchableOpacity
                style={styles.smallBtn}
                onPress={() => startPolling(jobId ?? "")}
                disabled={polling || !jobId || isDone(status, progress) || isFailed(status)}
              >
                <Text style={styles.smallBtnTxt}>
                  {polling ? "Polling..." : "Start Polling"}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.smallBtn, { marginLeft: 8 }]}
                onPress={stopPolling}
                disabled={!polling}
              >
                <Text style={styles.smallBtnTxt}>Stop Polling</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.statusCard}>
            <View style={styles.statusRow}>
              <Text style={styles.statusLabel}>Status</Text>
              <Text style={styles.statusValue}>
                {status
                  ? status.charAt(0).toUpperCase() + status.slice(1)
                  : "Pending"}
              </Text>
            </View>

            <View style={styles.statusRow}>
              <Text style={styles.statusLabel}>Progress</Text>
              <Text style={styles.statusValue}>
                {progress === null ? "—" : `${progress}%`}
              </Text>
            </View>

            {polling && (
              <View style={{ marginTop: 10, alignItems: "center" }}>
                <ActivityIndicator color="#0D47A1" />
                <Text style={{ marginTop: 6, color: "#444" }}>
                  Processing meeting audio...
                </Text>
              </View>
            )}

            {error && (
              <View style={{ marginTop: 10 }}>
                <Text style={styles.errorText}>Error: {error}</Text>
              </View>
            )}
          </View>

          <View style={{ marginTop: 20 }}>
            <Text style={{ textAlign: "center", color: "#666" }}>
              This page checks every 5 seconds and stops automatically when
              processing completes or fails.
            </Text>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

// ===== Styles (Status / Polling) =====
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F6FAFF" },
  header: { flexDirection: "row", alignItems: "center", padding: 14, backgroundColor: "#0D47A1" },
  logo: { width: 28, height: 28, marginRight: 10, tintColor: "#fff" },
  headerTitle: { color: "#fff", fontWeight: "800", fontSize: 18 },
  container: { padding: 16, flex: 1 },
  row: { flexDirection: "row", alignItems: "center", marginBottom: 12 },
  label: { fontSize: 12, color: "#666" },
  jobIdText: { fontSize: 14, color: "#15314a", fontWeight: "700", marginTop: 4 },
  controls: { flexDirection: "row", alignItems: "center" },
  smallBtn: {
    backgroundColor: "#1E4DB3",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
  },
  smallBtnTxt: { color: "#fff", fontWeight: "700", fontSize: 12 },
  statusCard: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e6f0ff",
  },
  statusRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6 },
  statusLabel: { color: "#7f8b99", fontWeight: "700" },
  statusValue: { color: "#15314a", fontWeight: "800" },
  errorText: { color: "red", marginTop: 6 },
});

// ===== Styles (Completed View) =====
const resultStyles = StyleSheet.create({
  scrollContainer: { flex: 1, backgroundColor: "#15314A" },
  scrollContent: { padding: 15, paddingBottom: 50 },
  resultCard: {
    backgroundColor: "#fff",
    borderRadius: 15,
    padding: 20,
    paddingTop: 45,
    position: "relative",
    marginBottom: 20,
  },
  backButton: { position: "absolute", top: 15, left: 15, padding: 5 },
  titleContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 15,
    position: "relative",
  },
  crown: { fontSize: 18, marginHorizontal: 5 },
  meetingTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: "#15314a",
    textAlign: "center",
    maxWidth: "70%",
  },
  editPill: {
    position: "absolute",
    right: 0,
    backgroundColor: "#1E4DB3",
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: "center",
    alignItems: "center",
  },
  editPillText: { color: "#fff", fontWeight: "bold", fontSize: 16 },
  sectionHeader: {
    fontSize: 14,
    fontWeight: "700",
    color: "#7f8b99",
    marginTop: 15,
    marginBottom: 5,
  },
  sectionContent: { fontSize: 14, color: "#15314a", lineHeight: 20 },
  attendeesRow: { flexDirection: "row", justifyContent: "flex-start", marginTop: 5 },
  attendeesColumn: { width: "50%", paddingRight: 10 },
  attendeeName: { fontSize: 14, color: "#15314a", marginBottom: 3, fontWeight: "600" },
  actionButtonGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-start",
    gap: 10,
  },
  actionPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0D47A1",
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 20,
    minWidth: "45%",
    justifyContent: "center",
  },
  actionPillIcon: { color: "#fff", fontSize: 10, marginRight: 5 },
  actionPillText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 14,
    textTransform: "capitalize",
  },
});
