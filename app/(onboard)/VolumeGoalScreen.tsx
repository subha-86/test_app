// app/(auth)/(onboard)/VolumeGoalScreen.tsx

import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  Modal,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuthApi } from "../hooks/authApi";

const FISCAL_START_MONTH_KEY = "fiscalStartMonth";
const TARGET_TEU_KEY = "targetTeu";

// ---------- number formatter ----------
const NF = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const formatNumber = (n?: number | null) =>
  n === null || n === undefined || Number.isNaN(n) ? "—" : NF.format(Math.round(n));
// -------------------------------------

export default function VolumeGoalScreen({
  next,
  prev,
  volumeTarget,
  setVolumeTarget,
  step = 4,
  totalSteps = 8,
}: {
  next: () => void;
  prev: () => void;
  volumeTarget: number;
  setVolumeTarget: (n: number) => void;
  step?: number;
  totalSteps?: number;
}) {
  const { get: authGet, put: authPut } = useAuthApi();
  const progress = (step / totalSteps) * 100;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [ytdTeu, setYtdTeu] = useState<number | null>(null);
  const [targetRevenue, setTargetRevenue] = useState<number>(0);
  const [targetMeetings, setTargetMeetings] = useState<number>(0);
  const [fiscalStartMonthNum, setFiscalStartMonthNum] = useState<number | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [tempValue, setTempValue] = useState("");

  const repeatRef = useRef<NodeJS.Timeout | null>(null);
  const delayRef = useRef<NodeJS.Timeout | null>(null);
  const stepRef = useRef(100);

  // cleanup
  useEffect(() => {
    return () => {
      repeatRef.current && clearInterval(repeatRef.current);
      delayRef.current && clearTimeout(delayRef.current);
    };
  }, []);

  // load local + server
  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        const [fiscalRaw, teuRaw] = await Promise.all([
          AsyncStorage.getItem(FISCAL_START_MONTH_KEY),
          AsyncStorage.getItem(TARGET_TEU_KEY),
        ]);

        if (!mounted) return;

        if (fiscalRaw) {
          const n = Number(JSON.parse(fiscalRaw)?.month ?? fiscalRaw);
          if (!Number.isNaN(n)) setFiscalStartMonthNum(n);
        }

        if (teuRaw) {
          const n = Number(JSON.parse(teuRaw));
          if (!Number.isNaN(n)) setVolumeTarget(n);
        }
      } catch {}

      try {
        const res = await authGet<{
          data?: {
            ytd_teu?: number;
            target_teu?: number;
            target_revenue?: number;
            target_meetings?: number;
          };
        }>("preferences/targets");

        if (!mounted) return;

        const d = res?.data ?? {};
        if (typeof d.ytd_teu === "number") setYtdTeu(Math.round(d.ytd_teu));
        if (typeof d.target_revenue === "number") setTargetRevenue(Math.round(d.target_revenue));
        if (typeof d.target_meetings === "number") setTargetMeetings(Math.round(d.target_meetings));

        if (typeof d.target_teu === "number") {
          const t = Math.round(d.target_teu);
          setVolumeTarget(t);
          await AsyncStorage.setItem(TARGET_TEU_KEY, JSON.stringify(t));
        }
      } catch {
        Alert.alert("Error", "Failed to load targets");
      } finally {
        mounted && setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [authGet, setVolumeTarget]);

  // months left
  const monthsLeft = (() => {
    if (!fiscalStartMonthNum) return 12;
    const current = new Date().getMonth() + 1;
    let m = (fiscalStartMonthNum + 12 - current) % 12;
    return m === 0 ? 12 : m;
  })();

  // local persist
  const persistLocal = async (n: number) => {
    try {
      await AsyncStorage.setItem(TARGET_TEU_KEY, JSON.stringify(n));
    } catch {}
  };

  // steppers
  const inc = () => {
    const v = Math.round(volumeTarget + stepRef.current);
    setVolumeTarget(v);
    persistLocal(v);
  };

  const dec = () => {
    const v = Math.max(0, Math.round(volumeTarget - stepRef.current));
    setVolumeTarget(v);
    persistLocal(v);
  };

  const startRepeat = (fn: () => void) => {
    delayRef.current = setTimeout(() => {
      repeatRef.current = setInterval(fn, 100);
    }, 350);
  };

  const stopRepeat = () => {
    delayRef.current && clearTimeout(delayRef.current);
    repeatRef.current && clearInterval(repeatRef.current);
  };

  // save to backend
  const onNext = async () => {
    setSaving(true);
    try {
      await authPut("preferences/targets", {
        teu: Math.round(volumeTarget),
        revenue: targetRevenue,
        meetings: targetMeetings,
      });
      await persistLocal(volumeTarget);
      next();
    } catch {
      Alert.alert("Save error", "Could not save volume target");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <ImageBackground source={require("../../assets/images/background.png")} style={styles.bg}>
        <SafeAreaView style={styles.safe}>
          <ActivityIndicator size="large" color="#1E4DB3" />
        </SafeAreaView>
      </ImageBackground>
    );
  }

  return (
    <ImageBackground source={require("../../assets/images/background.png")} style={styles.bg}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.container}>
          {/* Progress */}
          <View style={styles.progressBg}>
            <View style={[styles.progressFill, { width: `${progress}%` }]} />
          </View>

          {/* Header */}
          <View style={styles.header}>
            <View style={styles.avatar} />
            <Text style={styles.title}>Your Volume Goals</Text>
          </View>

          {/* Info */}
          <View style={styles.infoRow}>
            <View style={styles.infoCol}>
              <Text style={styles.infoText}>YTD TEUs</Text>
              <Text style={styles.highlight}>{formatNumber(ytdTeu)}</Text>
            </View>
            <View style={styles.infoCol}>
              <Text style={styles.infoText}>Months Left</Text>
              <Text style={styles.highlight}>{monthsLeft}</Text>
            </View>
          </View>

          {/* Center */}
          <View style={styles.center}>
            <Text style={styles.sectionTitle}>Annual Volume Target (TEUs)</Text>

            <View style={styles.controls}>
              <TouchableOpacity
                style={[styles.circleBtn, volumeTarget === 0 && styles.disabledBtn]}
                onPressIn={() => {
                  dec();
                  startRepeat(dec);
                }}
                onPressOut={stopRepeat}
              >
                <Text style={styles.btnText}>−</Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={() => {
                setTempValue(String(volumeTarget));
                setEditOpen(true);
              }}>
                <Text style={styles.amount}>{formatNumber(volumeTarget)} TEUs</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.circleBtn}
                onPressIn={() => {
                  inc();
                  startRepeat(inc);
                }}
                onPressOut={stopRepeat}
              >
                <Text style={styles.btnText}>+</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <TouchableOpacity onPress={prev}>
              <Text style={styles.prevTxt}>← Prev</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.nextBtn} onPress={onNext} disabled={saving}>
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.nextTxt}>Next →</Text>}
            </TouchableOpacity>
          </View>

          {/* Edit modal */}
          <Modal visible={editOpen} transparent animationType="fade">
            <View style={styles.modalBackdrop}>
              <View style={styles.modalCard}>
                <TextInput
                  style={styles.input}
                  keyboardType="number-pad"
                  value={tempValue}
                  onChangeText={(t) => setTempValue(t.replace(/[^\d]/g, ""))}
                />
                <TouchableOpacity
                  style={styles.nextBtn}
                  onPress={() => {
                    const v = Number(tempValue);
                    if (!Number.isNaN(v)) {
                      setVolumeTarget(v);
                      persistLocal(v);
                    }
                    setEditOpen(false);
                  }}
                >
                  <Text style={styles.nextTxt}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

// styles unchanged (clean + stable)
const styles = StyleSheet.create({
  bg: { flex: 1 },
  safe: { flex: 1 },
  container: { flex: 1, padding: 20 },
  progressBg: { height: 4, backgroundColor: "#e7eefb", borderRadius: 4, marginVertical: 20 },
  progressFill: { height: 4, backgroundColor: "#1E4DB3" },
  header: { flexDirection: "row", alignItems: "center", marginBottom: 20 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: "#1E4DB3", marginRight: 15 },
  title: { fontSize: 28, fontWeight: "800", color: "#0D47A1" },
  infoRow: { flexDirection: "row", marginBottom: 20 },
  infoCol: { flex: 1, alignItems: "center" },
  infoText: { color: "#1E4DB3" },
  highlight: { fontSize: 18, fontWeight: "700", color: "#1E4DB3" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  sectionTitle: { fontSize: 20, fontWeight: "700", marginBottom: 16 },
  controls: { flexDirection: "row", alignItems: "center" },
  circleBtn: { width: 70, height: 70, borderRadius: 35, borderWidth: 2, borderColor: "#1E4DB3", alignItems: "center", justifyContent: "center", backgroundColor: "#E4ECFF" },
  disabledBtn: { opacity: 0.5 },
  btnText: { fontSize: 36, color: "#1E4DB3" },
  amount: { fontSize: 32, fontWeight: "800", marginHorizontal: 20 },
  footer: { flexDirection: "row", justifyContent: "space-between", marginBottom: 30 },
  prevTxt: { fontSize: 18, fontWeight: "600" },
  nextBtn: { backgroundColor: "#1E4DB3", paddingHorizontal: 25, paddingVertical: 14, borderRadius: 30 },
  nextTxt: { color: "#fff", fontWeight: "700" },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)", justifyContent: "center", padding: 24 },
  modalCard: { backgroundColor: "#fff", borderRadius: 16, padding: 20 },
  input: { borderWidth: 1, borderColor: "#cfd6e6", borderRadius: 12, padding: 12, marginBottom: 10 },
});
