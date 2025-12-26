import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useRef, useState } from "react";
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
const TARGET_REVENUE_KEY = "targetRevenue";

const NF = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const formatCurrencyIntl = (n?: number | null) =>
  n == null || Number.isNaN(n) ? "—" : `$${NF.format(Math.round(n))}`;

export default function RevenueGoalScreen({
  next,
  prev,
  revenueTarget,
  setRevenueTarget,
  step,
  totalSteps,
}: {
  next: () => void;
  prev: () => void;
  revenueTarget: number;
  setRevenueTarget: (n: number) => void;
  step: number;
  totalSteps: number;
}) {
  const progress = (step / totalSteps) * 100;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [ytdRevenue, setYtdRevenue] = useState<number | null>(null);
  const [targetTeu, setTargetTeu] = useState<number | null>(null);
  const [targetMeetings, setTargetMeetings] = useState<number | null>(null);
  const [fiscalStartMonthNum, setFiscalStartMonthNum] = useState<number | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [tempValue, setTempValue] = useState("");

  const { get: authGet, put: authPut } = useAuthApi();

  const repeatRef = useRef<NodeJS.Timeout | null>(null);
  const delayTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const stepRef = useRef(100000);

  /* ---------------- Persist locally ---------------- */
  const persistRevenueTarget = useCallback(async (value: number) => {
    await AsyncStorage.setItem(TARGET_REVENUE_KEY, JSON.stringify(value));
  }, []);
  /* ------------------------------------------------ */

  /* ---------------- Load local data ---------------- */
  useEffect(() => {
    (async () => {
      const [fiscalRaw, targetRaw] = await Promise.all([
        AsyncStorage.getItem(FISCAL_START_MONTH_KEY),
        AsyncStorage.getItem(TARGET_REVENUE_KEY),
      ]);

      if (fiscalRaw) {
        const parsed = JSON.parse(fiscalRaw);
        if (parsed?.month) setFiscalStartMonthNum(parsed.month);
      }

      if (targetRaw) {
        const parsed = JSON.parse(targetRaw);
        if (typeof parsed === "number") setRevenueTarget(parsed);
      }
    })();
  }, [setRevenueTarget]);
  /* ------------------------------------------------ */

  /* ---------------- Load from API ---------------- */
  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      try {
        const resp = await authGet<{ data?: any }>("preferences/targets");
        if (!mounted) return;

        const d = resp?.data ?? {};
        if (typeof d.ytd_revenue === "number") setYtdRevenue(Math.round(d.ytd_revenue));
        if (typeof d.target_teu === "number") setTargetTeu(Math.round(d.target_teu));
        if (typeof d.target_meetings === "number")
          setTargetMeetings(Math.round(d.target_meetings));
        if (typeof d.target_revenue === "number") {
          const r = Math.round(d.target_revenue);
          setRevenueTarget(r);
          await persistRevenueTarget(r);
        }
      } finally {
        mounted && setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);
  /* ------------------------------------------------ */

  /* ---------------- Increment logic ---------------- */
  const increaseOnce = () => {
    const v = revenueTarget + stepRef.current;
    setRevenueTarget(v);
    persistRevenueTarget(v);
  };

  const decreaseOnce = () => {
    const v = Math.max(0, revenueTarget - stepRef.current);
    setRevenueTarget(v);
    persistRevenueTarget(v);
  };

  const startRepeat = (fn: () => void) => {
    delayTimeoutRef.current = setTimeout(() => {
      repeatRef.current = setInterval(fn, 100);
    }, 300);
  };

  const stopRepeat = () => {
    delayTimeoutRef.current && clearTimeout(delayTimeoutRef.current);
    repeatRef.current && clearInterval(repeatRef.current);
  };
  /* ------------------------------------------------ */

  const monthsLeft =
    fiscalStartMonthNum == null
      ? 12
      : ((fiscalStartMonthNum + 12 - (new Date().getMonth() + 1)) % 12) || 12;

  /* ================= SAVE ON NEXT ================= */
  const onNextPress = useCallback(async () => {
    const payloadRevenue = Math.round(revenueTarget);
    const payloadTeu = typeof targetTeu === "number" ? targetTeu : 0;
    const payloadMeetings = typeof targetMeetings === "number" ? targetMeetings : 0;

    setSaving(true);
    try {
      // 🔍 CONSOLE CHECK (requested)
      console.log("Saving Revenue Target →", {
        revenue: payloadRevenue,
        teu: payloadTeu,
        meetings: payloadMeetings,
      });

      await authPut("preferences/targets", {
        revenue: payloadRevenue,
        teu: payloadTeu,
        meetings: payloadMeetings,
      });

      await persistRevenueTarget(payloadRevenue);

      console.log("Revenue target saved ✅");
      next();
    } catch (err) {
      console.error("Failed to save revenue target ❌", err);
      Alert.alert("Save error", "Could not save revenue target. Please try again.");
    } finally {
      setSaving(false);
    }
  }, [authPut, revenueTarget, targetTeu, targetMeetings, next, persistRevenueTarget]);
  /* ================================================= */

  if (loading) {
    return (
      <ImageBackground
        source={require("../../assets/images/background.png")}
        style={styles.bg}
        resizeMode="cover"
      >
        <SafeAreaView style={styles.safe}>
          <ActivityIndicator size="large" color="#1E4DB3" />
        </SafeAreaView>
      </ImageBackground>
    );
  }

  return (
    <ImageBackground
      source={require("../../assets/images/background.png")}
      style={styles.bg}
      resizeMode="cover"
    >
      <SafeAreaView style={styles.safe}>
        <View style={styles.container}>
          <View style={styles.progressBackground}>
            <View style={[styles.progressFill, { width: `${progress}%` }]} />
          </View>

          <View style={styles.header}>
            <View style={styles.avatar} />
            <Text style={styles.title}>Your Revenue Goals</Text>
          </View>

          <View style={styles.info}>
            <Text style={styles.infoText}>
              YTD Revenue: <Text style={styles.highlight}>{formatCurrencyIntl(ytdRevenue)}</Text>
            </Text>
            <Text style={styles.infoText}>
              Months Left: <Text style={styles.highlight}>{monthsLeft}</Text>
            </Text>
          </View>

          <View style={styles.center}>
            <Text style={styles.sectionTitle}>Annual Revenue Target</Text>

            <View style={styles.controls}>
              <TouchableOpacity
                style={styles.circleBtn}
                onPressIn={() => {
                  decreaseOnce();
                  startRepeat(decreaseOnce);
                }}
                onPressOut={stopRepeat}
              >
                <Text style={styles.btnText}>−</Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={() => setEditOpen(true)}>
                <Text style={styles.amount}>{formatCurrencyIntl(revenueTarget)}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.circleBtn}
                onPressIn={() => {
                  increaseOnce();
                  startRepeat(increaseOnce);
                }}
                onPressOut={stopRepeat}
              >
                <Text style={styles.btnText}>+</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.footer}>
            <TouchableOpacity onPress={prev}>
              <Text style={styles.prevTxt}>← Prev</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.nextBtn}
              onPress={onNextPress}
              disabled={saving}
            >
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.nextTxt}>Next →</Text>}
            </TouchableOpacity>
          </View>

          {/* Modal unchanged */}
          <Modal visible={editOpen} transparent animationType="fade">
            <View style={styles.modalBackdrop}>
              <View style={styles.modalCard}>
                <TextInput
                  value={tempValue}
                  onChangeText={setTempValue}
                  keyboardType="number-pad"
                  style={styles.input}
                />
                <TouchableOpacity
                  style={styles.nextBtn}
                  onPress={() => {
                    const v = Number(tempValue);
                    if (!isNaN(v)) {
                      setRevenueTarget(v);
                      persistRevenueTarget(v);
                    }
                    setEditOpen(false);
                  }}
                >
                  <Text style={styles.nextTxt}>Set</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

/* ================= STYLES (UNCHANGED) ================= */

const styles = StyleSheet.create({
  bg: { flex: 1 },
  safe: { flex: 1 },
  container: { flex: 1, paddingHorizontal: 20, paddingVertical: 40 },
  progressBackground: { height: 4, backgroundColor: "#e7eefb", borderRadius: 4, marginBottom: 20, marginTop: 20 },
  progressFill: { height: 4, backgroundColor: "#1E4DB3" },
  header: { flexDirection: "row", alignItems: "center", marginBottom: 20 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: "#1E4DB3", marginRight: 15 },
  title: { fontSize: 28, fontWeight: "800", color: "#0a377aff" },
  info: { flexDirection: "row", justifyContent: "space-around", marginBottom: 40 },
  infoText: { fontSize: 12, color: "#2e3747ff" },
  highlight: { fontWeight: "700", color: "#1E4DB3" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  sectionTitle: { fontSize: 24, fontWeight: "700", marginBottom: 20 },
  controls: { flexDirection: "row", alignItems: "center" },
  circleBtn: { width: 50, height: 50, borderRadius: 32, borderWidth: 2, borderColor: "#1E4DB3", alignItems: "center", justifyContent: "center" },
  btnText: { fontSize: 36, color: "#1E4DB3" },
  amount: { fontSize: 36, fontWeight: "800", marginHorizontal: 20 },
  footer: { flexDirection: "row", justifyContent: "space-between", paddingBottom: 40 },
  prevTxt: { fontSize: 18, fontWeight: "600" },
  nextBtn: { backgroundColor: "#1E4DB3", paddingHorizontal: 25, paddingVertical: 14, borderRadius: 30 },
  nextTxt: { color: "#fff", fontWeight: "700" },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)", justifyContent: "center", padding: 24 },
  modalCard: { backgroundColor: "#fff", borderRadius: 16, padding: 20 },
  input: { borderWidth: 1, borderColor: "#cfd6e6", borderRadius: 12, padding: 12, marginBottom: 10 },
});
