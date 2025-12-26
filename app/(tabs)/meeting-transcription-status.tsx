import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View
} from "react-native";
import { useAuthApi } from "../hooks/authApi";

const BACKGROUND = require("../../assets/images/background.png");



/* ================= TYPES ================= */
type ApiResponse = {
  success: boolean;
  data?: any;
};

/* ================= HELPERS ================= */
const normalizeProgress = (p: any) =>
  Math.max(0, Math.min(100, Number(p) || 0));

const extractMeetingAnalysis = (data: any) => {
  const analysis = data?.result?.formatted?.meeting_analysis ?? {};
  return {
    meetingSummary:
      analysis?.meeting_summary?.executive_summary ??
      "No summary available.",

    activeSpeakers:
      analysis?.active_speakers_analysis?.participation_ranking ?? [],

    engagementMetrics:
      analysis?.active_speakers_analysis?.engagement_metrics ?? null,

    additionalInsights:
      analysis?.additional_insights?.topics_by_category ?? {},

    expertiseDemonstrated:
      analysis?.additional_insights?.expertise_demonstrated ?? [],

    positiveHighlights:
      analysis?.additional_insights?.positive_highlights ?? [],
  };
};

/* ================= SCREEN ================= */
export default function MeetingTranscriptionStatusScreen() {
  const { get, isLoaded, isSignedIn } = useAuthApi();
  const router = useRouter();

  const { job_id, post_plan_id } = useLocalSearchParams<{
    job_id?: string;
    post_plan_id?: string;
  }>();

  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<any>(null);
  const [popupShown, setPopupShown] = useState(false);

  const pollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  /* ================= CLEANUP ================= */
  useEffect(() => {
    return () => {
      mountedRef.current = false;
      if (pollTimer.current) clearTimeout(pollTimer.current);
    };
  }, []);

  const stopPolling = () => {
    if (pollTimer.current) {
      clearTimeout(pollTimer.current);
      pollTimer.current = null;
    }
  };

  /* ================= BUILD API URL ================= */
  const buildStatusUrl = () => {
    if (job_id) {
      return `meeting_transcription/status?job_id=${encodeURIComponent(
        String(job_id)
      )}`;
    }
    if (post_plan_id) {
      return `meeting_transcription/status?post_plan_id=${encodeURIComponent(
        String(post_plan_id)
      )}`;
    }
    return null;
  };

  /* ================= POLLING ================= */
  const poll = useCallback(async () => {
    const url = buildStatusUrl();
    if (!url) {
      router.replace("/(tabs)/prePlanCalander");
      return;
    }

    try {
      const resp = (await get(url)) as ApiResponse;

      if (!resp || !resp.success || !resp.data) {
        stopPolling();
        router.replace("/(tabs)/prePlanCalander");
        return;
      }

      const prog = normalizeProgress(resp.data.progress);
      setProgress(prog);

      /* 🔔 POPUP AT 30% */
      if (prog === 30 && !popupShown) {
        setPopupShown(true);
        Alert.alert(
          "Processing Meeting",
          "We are processing your meeting.\nPlease come back after some time.",
          [
            {
              text: "No",
              style: "cancel",
              onPress: () => setPopupShown(false),
            },
            {
              text: "Yes",
              onPress: () => {
                stopPolling();
                router.replace("/(tabs)/prePlanCalander");
              },
            },
          ]
        );
      }

      /* ✅ COMPLETED */
      if (prog >= 100) {
        stopPolling();
        setResult(extractMeetingAnalysis(resp.data));
        return;
      }

      /* 🔁 POLL AGAIN */
      pollTimer.current = setTimeout(() => {
        if (mountedRef.current) poll();
      }, 5000);
    } catch {
      stopPolling();
      router.replace("/(tabs)/prePlanCalander");
    }
  }, [get, job_id, post_plan_id, popupShown, router]);

  /* ================= AUTO START ================= */
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    poll();
  }, [isLoaded, isSignedIn, poll]);

  /* ================= NAVIGATION ================= */
  const onBack = () => {
    stopPolling();
    router.replace("/(tabs)/prePlanCalander");
  };

  const onReRecord = () => {
    stopPolling();

    if (!post_plan_id) {
      Alert.alert("Error", "Post plan id not found.");
      return;
    }

    router.replace({
      pathname: "/meeting-recording",
      params: {
        post_plan_id: String(post_plan_id),
        rerecord: "true",
      },
    });
  };

  /* ================= UI HELPERS ================= */
  const Card = ({ title, children }: any) => (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      {children}
    </View>
  );

  return (
  <ImageBackground
    source={BACKGROUND}
    style={{ flex: 1 }}
    resizeMode="cover"
  >
    <SafeAreaView style={[styles.safe, { backgroundColor: "transparent" }]}>
      
      <View style={styles.header}>
        <Pressable onPress={onBack} style={styles.backBtn}>
          <Text style={styles.backTxt}>←</Text>
        </Pressable>
      
        <Text style={styles.headerTitle}>Meeting Insights</Text>
      </View>

      {progress < 100 ? (
        <View style={styles.loading}>
          <Text style={styles.progressText}>{progress}%</Text>
          <ActivityIndicator size="large" color="#1E4DB3" />
          <Text style={styles.subText}>Analyzing meeting audio…</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          
          <Pressable style={styles.rerecordBtn} onPress={onReRecord}>
            <Text style={styles.rerecordTxt}>Re-record Meeting</Text>
          </Pressable>

          <Card title="Meeting Summary">
            <Text style={styles.text}>{result.meetingSummary}</Text>
          </Card>

          <Card title="Active Speakers">
            {result.activeSpeakers.map((s: any, i: number) => (
              <View key={i} style={styles.listItem}>
                <Text style={styles.bold}>
                  {s.speaker_name} ({s.participation_percentage}%)
                </Text>
                <Text style={styles.text}>{s.contribution_type}</Text>
              </View>
            ))}
          </Card>

          <Card title="Engagement Metrics">
            <Text style={styles.text}>
              {result.engagementMetrics?.interaction_patterns}
            </Text>
          </Card>

          <Card title="Additional Insights">
            {Object.entries(result.additionalInsights).map(
              ([key, values]: any) => (
                <View key={key} style={{ marginBottom: 8 }}>
                  <Text style={styles.bold}>{key.toUpperCase()}</Text>
                  {values.map((v: string, i: number) => (
                    <Text key={i} style={styles.text}>• {v}</Text>
                  ))}
                </View>
              )
            )}
          </Card>

          <Card title="Expertise Demonstrated">
            {result.expertiseDemonstrated.map((e: any, i: number) => (
              <Text key={i} style={styles.text}>
                • {e.speaker} — {e.expertise_area}
              </Text>
            ))}
          </Card>

          <Card title="Positive Highlights">
            {result.positiveHighlights.map((p: string, i: number) => (
              <Text key={i} style={styles.text}>• {p}</Text>
            ))}
          </Card>

        </ScrollView>
      )}
    </SafeAreaView>
  </ImageBackground>
);

}

/* ================= STYLES ================= */
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "transparent" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    
  },
  backBtn: { marginRight: 12 },
  backTxt: { color: "#070606ff", fontSize: 22, fontWeight: "800" },
  logo: { width: 28, height: 28, marginRight: 10, tintColor: "#fff" },
  headerTitle: { color: "#010000ff", fontWeight: "800", fontSize: 18 },

  loading: { flex: 1, justifyContent: "center", alignItems: "center" },
  progressText: { fontSize: 32, fontWeight: "900", color: "#1E4DB3" },
  subText: { marginTop: 10, color: "#e3dedeff" },

  content: { padding: 16 },

  rerecordBtn: {
    backgroundColor: "#FFECEC",
    borderWidth: 1,
    borderColor: "#030101ff",
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 16,
    alignItems: "center",
  },
  rerecordTxt: {
    color: "#100c0cff",
    fontWeight: "800",
    fontSize: 14,
  },

  card: {
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#e6f0ff",
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#15314a",
    marginBottom: 8,
  },

  text: { fontSize: 14, color: "#333", lineHeight: 20 },
  bold: { fontWeight: "700", color: "#15314a" },
  listItem: { marginBottom: 8 },
});
