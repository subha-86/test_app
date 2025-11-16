// app/(auth)/(onboard)/VolumeGoalScreen.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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

// --------------------- Number formatting helpers ---------------------
// Use 'en-US' for international notation with commas as thousands separators.
// Change the locale string if you prefer a different grouping (e.g. 'en-IN').
const NF = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const formatNumberIntl = (n?: number | null) => {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return NF.format(Math.round(n));
};
// --------------------------------------------------------------------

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
  const progress = ((step ?? 0) / (totalSteps || 1)) * 100;

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [ytdTeu, setYtdTeu] = useState<number | null>(null);
  const [targetRevenue, setTargetRevenue] = useState<number | null>(null);
  const [targetMeetings, setTargetMeetings] = useState<number | null>(null);
  const [fiscalStartMonthNum, setFiscalStartMonthNum] = useState<number | null>(null);

  // NEW: inline edit modal
  const [editOpen, setEditOpen] = useState(false);
  const [tempValue, setTempValue] = useState<string>("");

  // press-and-hold
  const repeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const delayTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stepRef = useRef<number>(100);

  useEffect(() => {
    return () => {
      if (delayTimeoutRef.current) { clearTimeout(delayTimeoutRef.current); delayTimeoutRef.current = null; }
      if (repeatRef.current) { clearInterval(repeatRef.current); repeatRef.current = null; }
    };
  }, []);

  // load local storage + server preferences
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [fiscalRaw, teuraw] = await Promise.all([
          AsyncStorage.getItem(FISCAL_START_MONTH_KEY),
          AsyncStorage.getItem(TARGET_TEU_KEY),
        ]);

        if (!mounted) return;

        // fiscal month (supports {month:N} or plain number)
        if (fiscalRaw) {
          try {
            const parsed = JSON.parse(fiscalRaw) as any;
            if (parsed && typeof parsed.month === "number") {
              setFiscalStartMonthNum(parsed.month);
            } else {
              const coerced = Number(fiscalRaw);
              if (!Number.isNaN(coerced) && coerced >= 1 && coerced <= 12) setFiscalStartMonthNum(coerced);
            }
          } catch {
            const coerced = Number(fiscalRaw);
            if (!Number.isNaN(coerced) && coerced >= 1 && coerced <= 12) setFiscalStartMonthNum(coerced);
          }
        }

        // local TEU quick restore
        if (teuraw) {
          try {
            const parsedTeu = JSON.parse(teuraw);
            if (typeof parsedTeu === "number") {
              setVolumeTarget(parsedTeu);
            } else {
              const coerced = Number(teuraw);
              if (!Number.isNaN(coerced)) setVolumeTarget(coerced);
            }
          } catch {
            const coerced = Number(teuraw);
            if (!Number.isNaN(coerced)) setVolumeTarget(coerced);
          }
        }
      } catch (err) {
        console.warn("Failed to read local storage for fiscal/teu", err);
      }

      // server-side
      setLoading(true);
      try {
        const resp = await authGet<{
          data?: {
            ytd_teu?: number;
            target_teu?: number;
            target_revenue?: number;
            target_meetings?: number;
          };
        }>("preferences/targets");

        if (!mounted) return;

        const d = resp?.data ?? {};
        if (typeof d.ytd_teu === "number") setYtdTeu(Math.round(d.ytd_teu));
        if (typeof d.target_revenue === "number") setTargetRevenue(Math.round(d.target_revenue));
        if (typeof d.target_meetings === "number") setTargetMeetings(Math.round(d.target_meetings));
        if (typeof d.target_teu === "number") {
          const t = Math.round(d.target_teu);
          setVolumeTarget(t);
          try { await AsyncStorage.setItem(TARGET_TEU_KEY, JSON.stringify(t)); } catch {}
        } else if (volumeTarget === 0) {
          const def = 1000;
          setVolumeTarget(def);
          try { await AsyncStorage.setItem(TARGET_TEU_KEY, JSON.stringify(def)); } catch {}
        }
      } catch (err) {
        console.error("Failed to load preferences/targets:", err);
        Alert.alert("Load error", "Could not load targets. Showing defaults.");
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authGet]);

  // persist TEU
  const persistTeuLocal = useCallback(async (val: number) => {
    try { await AsyncStorage.setItem(TARGET_TEU_KEY, JSON.stringify(val)); } catch {}
  }, []);

  // stepper
  const increaseOnce = useCallback(() => {
    const nextVal = Math.round(volumeTarget + stepRef.current);
    setVolumeTarget(nextVal);
    persistTeuLocal(nextVal);
  }, [volumeTarget, setVolumeTarget, persistTeuLocal]);

  const decreaseOnce = useCallback(() => {
    const nextVal = Math.max(0, Math.round(volumeTarget - stepRef.current));
    setVolumeTarget(nextVal);
    persistTeuLocal(nextVal);
  }, [volumeTarget, setVolumeTarget, persistTeuLocal]);

  const startRepeat = useCallback((fn: () => void) => {
    if (delayTimeoutRef.current) { clearTimeout(delayTimeoutRef.current); delayTimeoutRef.current = null; }
    if (repeatRef.current) { clearInterval(repeatRef.current); repeatRef.current = null; }
    delayTimeoutRef.current = setTimeout(() => { repeatRef.current = setInterval(fn, 100); }, 350);
  }, []);

  const stopRepeat = useCallback(() => {
    if (delayTimeoutRef.current) { clearTimeout(delayTimeoutRef.current); delayTimeoutRef.current = null; }
    if (repeatRef.current) { clearInterval(repeatRef.current); repeatRef.current = null; }
  }, []);

  const onMinusPressIn = () => { if (volumeTarget === 0) return; decreaseOnce(); startRepeat(decreaseOnce); };
  const onPlusPressIn = () => { increaseOnce(); startRepeat(increaseOnce); };
  const onPressOut = () => stopRepeat();

  // months left
  const computeMonthsLeft = (): number => {
    if (typeof fiscalStartMonthNum !== "number") return 12;
    const current = new Date().getMonth() + 1;
    let ml = (fiscalStartMonthNum + 12 - current) % 12;
    if (ml === 0) ml = 12;
    return ml;
  };
  const monthsLeft = computeMonthsLeft();

  // save
  const onNextPress = useCallback(async () => {
    const payloadTeu = Math.round(volumeTarget);
    const payloadRevenue = typeof targetRevenue === "number" ? targetRevenue : 0;
    const payloadMeetings = typeof targetMeetings === "number" ? targetMeetings : 0;

    setSaving(true);
    try {
      await authPut("preferences/targets", {
        teu: payloadTeu,
        revenue: payloadRevenue,
        meetings: payloadMeetings,
      });
      try { await AsyncStorage.setItem(TARGET_TEU_KEY, JSON.stringify(payloadTeu)); } catch {}
      next();
    } catch (err) {
      console.error("Failed to save preferences/targets (teu):", err);
      Alert.alert("Save error", "Could not save TEU target. Please try again.");
    } finally {
      setSaving(false);
    }
  }, [authPut, volumeTarget, targetRevenue, targetMeetings, next]);

  // --- Inline edit modal handlers ---
  const openEdit = () => {
    setTempValue(String(Math.max(0, Math.round(volumeTarget))));
    setEditOpen(true);
  };
  const closeEdit = () => setEditOpen(false);
  const commitEdit = () => {
    const digits = tempValue.replace(/[^\d]/g, "");
    const num = Number(digits);
    if (Number.isFinite(num) && num >= 0) {
      setVolumeTarget(num);
      persistTeuLocal(num);
      setEditOpen(false);
    } else {
      Alert.alert("Invalid value", "Please enter a valid whole number.");
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.progressBackground}>
          <View style={[styles.progressFill, { width: `${progress}%` }]} />
        </View>

        <View style={styles.header}>
          <View style={styles.avatar} />
          <Text style={styles.title}>Your Volume Goals</Text>
        </View>

        <View style={styles.center}>
          <ActivityIndicator size="large" color="#1E4DB3" />
        </View>

        <View style={styles.footer}>
          <TouchableOpacity onPress={prev}>
            <Text style={styles.prevTxt}>← Prev</Text>
          </TouchableOpacity>
          <View style={[styles.nextBtn, { opacity: 0.6 }]}>
            <Text style={styles.nextTxt}>Next →</Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.progressBackground}>
        <View style={[styles.progressFill, { width: `${progress}%` }]} />
      </View>

      <View style={styles.header}>
        <View style={styles.avatar} />
        <Text style={styles.title}>Your Volume Goals</Text>
      </View>

      <View style={styles.infoRow}>
        <View style={styles.infoCol}>
          <Text style={styles.infoText}>YTD TEUs</Text>
          <Text style={styles.highlight}>
            {formatNumberIntl(ytdTeu)}
          </Text>
        </View>

        <View style={styles.infoCol}>
          <Text style={styles.infoText}>Months Left</Text>
          <Text style={styles.highlight}>{monthsLeft}</Text>
        </View>
      </View>

      <View style={styles.center}>
        <Text style={styles.sectionTitle}>Annual Volume Target (TEUs)</Text>

        <View style={styles.controls}>
          <TouchableOpacity
            style={[styles.circleBtn, volumeTarget === 0 && styles.disabledBtn]}
            onPressIn={onMinusPressIn}
            onPressOut={onPressOut}
            disabled={volumeTarget === 0}
          >
            <Text style={styles.btnText}>−</Text>
          </TouchableOpacity>

          {/* Tap amount to open numeric input */}
          <TouchableOpacity onPress={openEdit} activeOpacity={0.7}>
            <Text style={styles.amount}>{formatNumberIntl(volumeTarget)} TEUs</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.circleBtn} onPressIn={onPlusPressIn} onPressOut={onPressOut}>
            <Text style={styles.btnText}>+</Text>
          </TouchableOpacity>
        </View>

        {/* Optional explicit "Edit" chip for discoverability */}
        <TouchableOpacity onPress={openEdit} style={styles.editChip}>
          <Text style={styles.editChipText}>Edit</Text>
        </TouchableOpacity>

        <Text style={styles.hint}>Adjust your annual volume target if needed.</Text>
      </View>

      <View style={styles.footer}>
        <TouchableOpacity onPress={prev}>
          <Text style={styles.prevTxt}>← Prev</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.nextBtn} onPress={onNextPress} disabled={saving || volumeTarget === 0}>
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.nextTxt}>Next →</Text>}
        </TouchableOpacity>
      </View>

      {/* Number Pad Modal */}
      <Modal visible={editOpen} transparent animationType="fade" onRequestClose={closeEdit}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Enter TEU Target</Text>

            <TextInput
              style={styles.input}
              value={tempValue}
              onChangeText={(t) => setTempValue(t.replace(/[^\d]/g, ""))}
              placeholder="0"
              inputMode="numeric"
              keyboardType="number-pad"
              returnKeyType="done"
              onSubmitEditing={commitEdit}
              maxLength={9}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity onPress={closeEdit} style={[styles.modalBtn, styles.cancelBtn]}>
                <Text style={styles.modalBtnTextCancel}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={commitEdit} style={[styles.modalBtn, styles.saveBtn]}>
                <Text style={styles.modalBtnText}>Save</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.modalHint}>Only whole numbers are allowed.</Text>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 20, backgroundColor: "#fff", paddingVertical: 40 },
  progressBackground: {
    height: 4, width: "100%", backgroundColor: "#e7eefb", borderRadius: 4, marginBottom: 20, marginTop: 20,
  },
  progressFill: { height: 4, backgroundColor: "#1E4DB3", borderRadius: 4 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 10, marginBottom: 20, marginTop: 20 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: "#1E4DB3", marginRight: 15 },
  title: { fontSize: 28, fontWeight: "800", flex: 1, textAlign: "left", color: "#0D47A1" },

  infoRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 20 },
  infoCol: { alignItems: "center", flex: 1 },
  infoText: { color: "#707885", fontSize: 14 },
  highlight: { color: "#1E4DB3", fontWeight: "700", fontSize: 18 },

  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingBottom:60 },
  sectionTitle: { fontSize: 20, fontWeight: "700", marginBottom: 16 },
  controls: { flexDirection: "row", alignItems: "center", marginTop: 12 },
  circleBtn: {
    width: 70, height: 70, borderRadius: 35, borderWidth: 2, borderColor: "#1E4DB3",
    alignItems: "center", justifyContent: "center", backgroundColor: "#E4ECFF",
  },
  disabledBtn: { borderColor: "#cfd6e6", opacity: 0.5, backgroundColor: "#f5f5f5" },
  btnText: { fontSize: 36, color: "#1E4DB3", fontWeight: "300" },
  amount: { fontSize: 32, fontWeight: "800", marginHorizontal: 20, minWidth: 160, textAlign: "center" },
  editChip: {
    marginTop: 12, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    backgroundColor: "#E4ECFF", borderWidth: 1, borderColor: "#1E4DB3",
  },
  editChipText: { color: "#1E4DB3", fontWeight: "700", fontSize: 14 },
  hint: { color: "#8b94a2", marginTop: 24, fontSize: 14 },

  footer: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 18, marginBottom: 20 },
  prevTxt: { color: "#333", fontSize: 18, fontWeight: "600" },
  nextBtn: {
    backgroundColor: "#1E4DB3", paddingHorizontal: 25, paddingVertical: 14, borderRadius: 30,
    minWidth: 120, justifyContent: "center", alignItems: "center",
  },
  nextTxt: { color: "#fff", fontWeight: "700", fontSize: 16 },

  // Modal styles
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)", alignItems: "center", justifyContent: "center", padding: 24 },
  modalCard: { width: "100%", borderRadius: 16, backgroundColor: "#fff", padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: "800", marginBottom: 10, color: "#0D47A1" },
  input: { borderWidth: 1, borderColor: "#cfd6e6", borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 18 },
  modalActions: { marginTop: 14, flexDirection: "row", justifyContent: "flex-end", gap: 10 },
  modalBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12 },
  cancelBtn: { backgroundColor: "#f1f4fb" },
  saveBtn: { backgroundColor: "#1E4DB3" },
  modalBtnText: { color: "#fff", fontWeight: "700" },
  modalBtnTextCancel: { color: "#0D47A1", fontWeight: "700" },
  modalHint: { marginTop: 8, color: "#8b94a2", fontSize: 12 },
});
