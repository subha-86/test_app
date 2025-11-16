// app/meeting-recording.tsx
import { MaterialIcons } from "@expo/vector-icons";
import { Audio } from "expo-av";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Image,
    SafeAreaView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { useAuthApi } from "../hooks/authApi";

const LOGO = require("../../assets/images/logo.png");
const UPLOAD_LANG = "en";

type StartResponse = {
  session_id?: string | null;
  data?: {
    success?: boolean;
    message?: string;
    job_id?: string;
    jobId?: string;
    status?: "pending" | "processing" | "completed" | "failed" | string;
  } | null;
  success?: boolean;
  execution_time?: number;
  error_message?: string | null;
};

export default function MeetingRecordingScreen() {
  const router = useRouter();
  const { api, isLoaded, isSignedIn } = useAuthApi();

  const recordingRef = useRef<Audio.Recording | null>(null);
  const isMountedRef = useRef(true);

  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [durationMillis, setDurationMillis] = useState<number | null>(null);

  // mount/unmount + audio mode
  useEffect(() => {
    isMountedRef.current = true;
    (async () => {
      try {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: true,
          playsInSilentModeIOS: true,
          staysActiveInBackground: false,
          shouldDuckAndroid: true,
          playThroughEarpieceAndroid: false,
        });
      } catch (e) {
        console.warn("Failed to set audio mode:", e);
      }
    })();

    return () => {
      isMountedRef.current = false;
      const rec = recordingRef.current;
      if (rec) {
        rec.stopAndUnloadAsync().catch(() => {});
        recordingRef.current = null;
      }
    };
  }, []);

  // High-quality recording preset
  const RECORDING_OPTIONS_PRESET: Audio.RecordingOptions = {
    android: {
      extension: ".m4a",
      outputFormat: Audio.AndroidOutputFormat.MPEG_4,
      audioEncoder: Audio.AndroidAudioEncoder.AAC,
      sampleRate: 44100,
      numberOfChannels: 2,
      bitRate: 128000,
    },
    ios: {
        extension: ".m4a",
        outputFormat: Audio.IOSOutputFormat.MPEG4AAC,
        sampleRate: 44100,
        numberOfChannels: 2,
        bitRate: 128000,
        audioQuality: 0
    },
    web: {
      mimeType: "audio/webm",
      bitsPerSecond: 128000,
    },
  };

  const pickNameAndMime = (uri: string) => {
    const ext = uri.includes(".") ? uri.split(".").pop()?.toLowerCase() : undefined;
    const safeExt = ext && ["m4a", "aac", "mp4", "caf"].includes(ext) ? ext : "m4a";
    const mime = safeExt === "aac" ? "audio/aac" : "audio/mp4"; // m4a container => audio/mp4
    return { name: `recording.${safeExt}`, mime };
  };

  const uploadRecording = useCallback(async () => {
    try {
      const rec = recordingRef.current;
      if (!rec) return Alert.alert("No recording", "Record something first.");

      const uri = rec.getURI();
      if (!uri) return Alert.alert("Missing file", "Could not get recording file.");

      if (!isSignedIn) {
        if (isMountedRef.current) setIsProcessing(false);
        return Alert.alert("Not signed in", "You must be signed in to upload.");
      }

      if (isMountedRef.current) setIsProcessing(true);

      const { name, mime } = pickNameAndMime(uri);
      const form = new FormData();
      form.append(
        "file",
        {
          uri,
          name,
          type: mime,
        } as unknown as any
      );

      const path = `meeting_transcription/start?language=${encodeURIComponent(UPLOAD_LANG)}`;
      const resp = await api.post(path, form, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      const body: StartResponse = resp?.data ?? {};
      const jobId = body?.data?.job_id ?? body?.data?.jobId ?? null;

      // ✅ Only navigate if jobId exists

      console.log("Upload response:", body);
      console.log("Transcription job ID:", jobId);
      if (jobId) {
        router.push(
          `/meeting-transcription-status?jobId=${encodeURIComponent(String(jobId))}`
        );
      } else {
        const serverMsg =
          body?.data?.message ||
          body?.error_message ||
          "Could not start transcription job.";
        console.warn("Upload response without job id:", body);
        Alert.alert("Upload Error", serverMsg);
      }
    } catch (e: any) {
      console.error("Upload failed:", e);
      Alert.alert("Upload failed", e?.message ?? "Network error while uploading.");
    } finally {
      if (isMountedRef.current) setIsProcessing(false);
    }
  }, [api, router, isSignedIn]);

  const stopRecording = useCallback(
    async (autoUpload = false) => {
      const rec = recordingRef.current;
      if (!rec) return;
      if (isMountedRef.current) setIsProcessing(true);
      try {
        await rec.stopAndUnloadAsync();
        const status = await rec.getStatusAsync();
        if (isMountedRef.current) {
          setDurationMillis(status.durationMillis ?? null);
          setIsRecording(false);
        }
        if (autoUpload) {
          setTimeout(() => {
            if (isMountedRef.current) uploadRecording();
          }, 100);
        }
      } catch (e: any) {
        console.error("Stop recording failed:", e);
        Alert.alert("Recording error", e?.message ?? "Could not stop recording.");
      } finally {
        if (!autoUpload && isMountedRef.current) setIsProcessing(false);
      }
    },
    [uploadRecording]
  );

  const startRecording = useCallback(async () => {
    if (!isLoaded) {
      Alert.alert("Auth not ready", "Please wait a moment.");
      return;
    }
    try {
      const perm = await Audio.requestPermissionsAsync();
      const granted = (perm as any).granted ?? (perm as any).status === "granted";
      if (!granted) {
        Alert.alert("Permission required", "Microphone permission is required to record.");
        return;
      }

      if (isMountedRef.current) setIsProcessing(true);

      const rec = new Audio.Recording();
      await rec.prepareToRecordAsync(RECORDING_OPTIONS_PRESET);
      await rec.startAsync();
      recordingRef.current = rec;
      if (isMountedRef.current) {
        setIsRecording(true);
        setDurationMillis(null);
      }
    } catch (e: any) {
      console.error("Start recording failed:", e);
      Alert.alert("Recording error", e?.message ?? "Could not start recording.");
    } finally {
      if (isMountedRef.current) setIsProcessing(false);
    }
  }, [isLoaded]);

  // Live mm:ss timer while recording
  useEffect(() => {
    if (!isRecording) return;
    const id = setInterval(async () => {
      try {
        const s = await recordingRef.current?.getStatusAsync();
        if (s && "durationMillis" in s && isMountedRef.current) {
          setDurationMillis(s.durationMillis ?? null);
        }
      } catch {}
    }, 500);
    return () => clearInterval(id);
  }, [isRecording]);

  const mmss = (ms?: number | null) => {
    if (ms === undefined || ms === null) return "";
    const total = Math.floor(ms / 1000);
    const m = Math.floor(total / 60).toString().padStart(2, "0");
    const s = (total % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  const renderPrimary = () => {
    if (isProcessing) return <ActivityIndicator color="#fff" />;
    if (isRecording) return <Text style={styles.primaryBtnText}>Stop</Text>;
    if (durationMillis) return <Text style={styles.primaryBtnText}>Record Again</Text>;
    return <Text style={styles.primaryBtnText}>Record</Text>;
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Image source={LOGO} style={styles.logo} />
        <Text style={styles.title}>Record Meeting</Text>
      </View>

      <View style={styles.container}>
        <View style={styles.center}>
          <MaterialIcons name="mic" size={68} color="#1E4DB3" />

          {!!durationMillis && (
            <Text
              style={{
                marginTop: 10,
                marginBottom: 6,
                fontWeight: "700",
                color: isRecording ? "#D9534F" : "#333",
              }}
            >
              {mmss(durationMillis)}
            </Text>
          )}

          <Text style={styles.hint}>
            {isRecording ? "Recording… speak now" : "Tap Record to create meeting audio"}
          </Text>

          <TouchableOpacity
            style={[styles.primaryBtn, isRecording ? styles.primaryBtnRecording : null]}
            onPress={async () => {
              if (isProcessing) return;
              if (isRecording) {
                await stopRecording(true); // auto-upload on stop
              } else {
                await startRecording();
              }
            }}
            disabled={isProcessing}
          >
            {renderPrimary()}
          </TouchableOpacity>

          {/* Uploading indicator after recording */}
          {!isRecording && durationMillis && isProcessing && (
            <View style={[styles.uploadBtn, { backgroundColor: "#1E4DB3" }]}>
              <ActivityIndicator color="#fff" />
              <Text style={[styles.uploadBtnText, { marginLeft: 10 }]}>Uploading...</Text>
            </View>
          )}

          {/* Discard when recording done and not processing */}
          {!isRecording && durationMillis && !isProcessing && (
            <TouchableOpacity
              onPress={async () => {
                try {
                  const rec = recordingRef.current;
                  if (rec) await rec.stopAndUnloadAsync().catch(() => {});
                } catch {}
                recordingRef.current = null;
                setDurationMillis(null);
                setIsRecording(false);
              }}
              style={styles.clearBtn}
            >
              <Text style={styles.clearBtnText}>Discard</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F6FAFF" },
  header: { flexDirection: "row", alignItems: "center", padding: 16, backgroundColor: "#0D47A1" },
  logo: { width: 28, height: 28, marginRight: 10, tintColor: "#fff" },
  title: { color: "#fff", fontWeight: "800", fontSize: 18 },
  container: { flex: 1, padding: 24, justifyContent: "center" },
  center: { alignItems: "center" },
  hint: { color: "#666", marginBottom: 18, textAlign: "center" },
  primaryBtn: {
    backgroundColor: "#1E4DB3",
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 28,
    minWidth: 180,
    alignItems: "center",
  },
  primaryBtnRecording: { backgroundColor: "#D9534F" },
  primaryBtnText: { color: "#fff", fontWeight: "800", fontSize: 16 },
  uploadBtn: {
    marginTop: 14,
    backgroundColor: "#3F8CFF",
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  uploadBtnText: { color: "#fff", fontWeight: "700" },
  clearBtn: { marginTop: 10 },
  clearBtnText: { color: "#D9534F", fontWeight: "700" },
});
