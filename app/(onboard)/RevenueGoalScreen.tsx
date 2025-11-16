// app/(auth)/(onboard)/RevenueGoalScreen.tsx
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
import { useAuthApi } from "../hooks/authApi"; // adjust path if needed

const FISCAL_START_MONTH_KEY = "fiscalStartMonth"; // from FiscalYearScreen
const TARGET_REVENUE_KEY = "targetRevenue"; // new local storage key

// --------------------- Number formatting helpers ---------------------
// Use 'en-US' for international notation with commas as thousands separators.
// If you want device locale instead, replace 'en-US' with undefined.
const NF = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const formatNumberIntl = (n?: number | null) => {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return NF.format(Math.round(n));
};
const formatCurrencyIntl = (n?: number | null) => {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return `$${NF.format(Math.round(n))}`;
};
// --------------------------------------------------------------------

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
  // Calculate progress based on current step index (0-based)
  const progress = (step / totalSteps) * 100;

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [ytdRevenue, setYtdRevenue] = useState<number | null>(null);
  const [targetTeu, setTargetTeu] = useState<number | null>(null);
  const [targetMeetings, setTargetMeetings] = useState<number | null>(null);
  const [fiscalStartMonthNum, setFiscalStartMonthNum] = useState<number | null>(null);

  // NEW: inline edit modal state
  const [editOpen, setEditOpen] = useState(false);
  const [tempValue, setTempValue] = useState<string>("");

  const { get: authGet, put: authPut } = useAuthApi();

  // --- Refs for holding and incrementing ---
  const repeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const delayTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Increased step for a better user experience with large numbers
  const stepRef = useRef<number>(100000);

  // --- Utility: Save revenue target locally ---
  const persistRevenueTarget = useCallback(async (value: number) => {
    try {
      await AsyncStorage.setItem(TARGET_REVENUE_KEY, JSON.stringify(value));
    } catch (err) {
      console.warn("Failed to save revenue target locally:", err);
    }
  }, []);

  // --- Load fiscal month + target revenue from storage on mount ---
  useEffect(() => {
    (async () => {
      try {
        const [fiscalRaw, targetRaw] = await Promise.all([
          AsyncStorage.getItem(FISCAL_START_MONTH_KEY),
          AsyncStorage.getItem(TARGET_REVENUE_KEY),
        ]);

        // Fiscal month
        if (fiscalRaw) {
          try {
            const parsed = JSON.parse(fiscalRaw) as { month?: number };
            if (parsed?.month && parsed.month >= 1 && parsed.month <= 12)
              setFiscalStartMonthNum(parsed.month);
          } catch {
            // Fallback if storage was just the month number string
            const coerced = Number(fiscalRaw);
            if (!isNaN(coerced) && coerced >= 1 && coerced <= 12)
              setFiscalStartMonthNum(coerced);
          }
        }

        // Revenue target
        if (targetRaw) {
          const parsed = JSON.parse(targetRaw);
          if (typeof parsed === "number" && parsed > 0) setRevenueTarget(parsed);
        }
      } catch (err) {
        console.warn("Failed to load local data:", err);
      }
    })();
  }, [setRevenueTarget]);

  // --- Load targets from API ---
  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      try {
        const resp = await authGet<{
          data?: {
            ytd_revenue?: number;
            target_teu?: number;
            target_meetings?: number;
            target_revenue?: number;
          };
        }>("preferences/targets");

        if (!mounted) return;

        const d = resp?.data ?? {};
        if (typeof d.ytd_revenue === "number") setYtdRevenue(Math.round(d.ytd_revenue));
        if (typeof d.target_teu === "number") setTargetTeu(Math.round(d.target_teu));
        if (typeof d.target_meetings === "number")
          setTargetMeetings(Math.round(d.target_meetings));

        if (typeof d.target_revenue === "number") {
          const rounded = Math.round(d.target_revenue);
          setRevenueTarget(rounded);
          await persistRevenueTarget(rounded);
        } else if (revenueTarget === 0) {
          // If no revenue target is set and state is 0, initialize to a reasonable default
          const defaultTarget = 500000;
          setRevenueTarget(defaultTarget);
          await persistRevenueTarget(defaultTarget);
        }
      } catch (err) {
        console.error("Failed to load preferences/targets:", err);
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authGet, setRevenueTarget, persistRevenueTarget]);

  // --- Hold increment/decrement logic ---
  useEffect(() => {
    return () => {
      // Cleanup on unmount
      if (delayTimeoutRef.current) clearTimeout(delayTimeoutRef.current);
      if (repeatRef.current) clearInterval(repeatRef.current);
    };
  }, []);

  const increaseOnce = useCallback(() => {
    const nextVal = Math.round(revenueTarget + stepRef.current);
    setRevenueTarget(nextVal);
    persistRevenueTarget(nextVal);
  }, [revenueTarget, setRevenueTarget, persistRevenueTarget]);

  const decreaseOnce = useCallback(() => {
    const nextVal = Math.max(0, Math.round(revenueTarget - stepRef.current));
    setRevenueTarget(nextVal);
    persistRevenueTarget(nextVal);
  }, [revenueTarget, setRevenueTarget, persistRevenueTarget]);

  const startRepeat = useCallback((fn: () => void) => {
    if (delayTimeoutRef.current) clearTimeout(delayTimeoutRef.current);
    if (repeatRef.current) clearInterval(repeatRef.current);

    delayTimeoutRef.current = setTimeout(() => {
      repeatRef.current = setInterval(fn, 100); // Faster interval for large steps
    }, 300); // Shorter initial delay
  }, []);

  const stopRepeat = useCallback(() => {
    if (delayTimeoutRef.current) clearTimeout(delayTimeoutRef.current);
    if (repeatRef.current) clearInterval(repeatRef.current);
  }, []);

  const onMinusPressIn = () => {
    if (revenueTarget === 0) return;
    decreaseOnce();
    startRepeat(decreaseOnce);
  };
  const onPlusPressIn = () => {
    increaseOnce();
    startRepeat(increaseOnce);
  };
  const onPressOut = () => stopRepeat();

  // --- Save to API ---
  const onNext = async () => {
    // Use existing targets for other metrics, only focusing on revenue here
    const payloadTeu = typeof targetTeu === "number" ? targetTeu : 0;
    const payloadMeetings = typeof targetMeetings === "number" ? targetMeetings : 0;
    const payloadRevenue = Math.round(revenueTarget);

    setSaving(true);
    try {
      await authPut("preferences/targets", {
        teu: payloadTeu,
        revenue: payloadRevenue,
        meetings: payloadMeetings,
      });

      // persist locally too
      await persistRevenueTarget(payloadRevenue);

      next();
    } catch (err) {
      console.error("Failed to save preferences/targets:", err);
      Alert.alert("Save error", "Could not save targets. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  // --- Calculate months left ---
  const computeMonthsLeft = (): number => {
    try {
      if (!fiscalStartMonthNum) return 12; // Default to 12 if fiscal start is unknown
      const fiscalStart = fiscalStartMonthNum;
      const now = new Date();
      const current = now.getMonth() + 1;
      // Calculate months remaining until the start of the next fiscal year
      let monthsLeft = (fiscalStart + 12 - current) % 12;
      if (monthsLeft === 0) monthsLeft = 12; // If current month is fiscal start, 12 months left
      return monthsLeft;
    } catch {
      return 12;
    }
  };
  const monthsLeft = computeMonthsLeft();

  // --- Handlers for inline edit modal ---
  const openEdit = () => {
    setTempValue(String(Math.max(0, Math.round(revenueTarget))));
    setEditOpen(true);
  };

  const closeEdit = () => setEditOpen(false);

  const commitEdit = () => {
    // keep only digits, allow large numbers
    const digits = tempValue.replace(/[^\d]/g, "");
    const num = Number(digits);
    if (Number.isFinite(num) && num >= 0) {
      setRevenueTarget(num);
      persistRevenueTarget(num);
      setEditOpen(false);
    } else {
      Alert.alert("Invalid value", "Please enter a valid number.");
    }
  };

  // --- Loading State UI ---
  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.progressBackground}>
          <View style={[styles.progressFill, { width: `${progress}%` }]} />
        </View>
        <View style={styles.header}>
          <View style={styles.avatar} />
          <Text style={styles.title}>Your Revenue Goals</Text>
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

  // --- Main UI ---
  return (
    <SafeAreaView style={styles.container}>
      {/* Progress Bar */}
      <View style={styles.progressBackground}>
        <View style={[styles.progressFill, { width: `${progress}%` }]} />
      </View>

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.avatar} />
        <Text style={styles.title}>Your Revenue Goals</Text>
      </View>

      {/* Info Panel */}
      <View style={styles.info}>
        <Text style={styles.infoText}>
          YTD Revenue:&nbsp;
          <Text style={styles.highlight}>
            {typeof ytdRevenue === "number" ? formatCurrencyIntl(ytdRevenue) : "—"}
          </Text>
        </Text>
        <Text style={styles.infoText}>
          Months Left:&nbsp;
          <Text style={styles.highlight}>{monthsLeft}</Text>
        </Text>
      </View>

      {/* Stepper + Edit */}
      <View style={styles.center}>
        <Text style={styles.sectionTitle}>Annual Revenue Target</Text>

        <View style={styles.controls}>
          <TouchableOpacity
            style={[styles.circleBtn, revenueTarget === 0 && styles.disabledBtn]}
            onPressIn={onMinusPressIn}
            onPressOut={onPressOut}
            disabled={revenueTarget === 0}
          >
            <Text style={styles.btnText}>−</Text>
          </TouchableOpacity>

          {/* Tap amount to edit */}
          <TouchableOpacity onPress={openEdit} activeOpacity={0.7}>
            <Text style={styles.amount}>
              {formatCurrencyIntl(revenueTarget)}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.circleBtn}
            onPressIn={onPlusPressIn}
            onPressOut={onPressOut}
          >
            <Text style={styles.btnText}>+</Text>
          </TouchableOpacity>
        </View>

        {/* Explicit "Edit" action (optional but discoverable) */}
        <TouchableOpacity onPress={openEdit} style={styles.editChip}>
          <Text style={styles.editChipText}>Edit</Text>
        </TouchableOpacity>

        <Text style={styles.hint}>Adjust your annual revenue target if needed.</Text>
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <TouchableOpacity onPress={prev}>
          <Text style={styles.prevTxt}>← Prev</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.nextBtn}
          onPress={onNext}
          disabled={saving || revenueTarget === 0}
        >
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.nextTxt}>Next →</Text>}
        </TouchableOpacity>
      </View>

      {/* Number Pad Modal */}
      <Modal
        visible={editOpen}
        transparent
        animationType="fade"
        onRequestClose={closeEdit}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Enter Target</Text>

            <TextInput
              style={styles.input}
              value={tempValue}
              onChangeText={(t) => setTempValue(t.replace(/[^\d]/g, ""))}
              placeholder="0"
              inputMode="numeric"
              keyboardType="number-pad"
              returnKeyType="done"
              onSubmitEditing={commitEdit}
              maxLength={12} // prevent accidental huge input
            />

            <View style={styles.modalActions}>
              <TouchableOpacity onPress={closeEdit} style={[styles.modalBtn, styles.cancelBtn]}>
                <Text style={styles.modalBtnTextCancel}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={commitEdit} style={[styles.modalBtn, styles.saveBtn]}>
                <Text style={styles.modalBtnText}>Set</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.modalHint}>Only numbers are allowed.</Text>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1, paddingHorizontal: 20, backgroundColor: "#fff", paddingVertical: 40,
  },

  // --- Progress Bar Styles ---
  progressBackground: {
    height: 4,
    width: "100%",
    backgroundColor: "#e7eefb",
    borderRadius: 4,
    marginBottom: 20,
    marginTop: 20,
    paddingHorizontal: 0
  },
  progressFill: { height: 4, backgroundColor: "#1E4DB3", borderRadius: 4 },

  // --- Header Styles ---
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    marginBottom: 20,
  },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: "#1E4DB3", marginRight: 15 },
  title: {
    fontFamily: "Urbanist",
    fontSize: 28,
    fontWeight: "800",
    flex: 1,
    textAlign: "left",
    color: "#0D47A1"
  },

  // --- Info Panel Styles ---
  info: {
    marginTop: 12,
    alignItems: "center",
    paddingVertical: 10,
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    marginBottom: 40,
  },
  infoText: { fontFamily: "Urbanist", color: "#707885", fontSize: 16 },
  highlight: { color: "#1E4DB3", fontWeight: "700" },

  // --- Center Control Styles ---
  center: {
    flex: 1, alignItems: "center", justifyContent: "center",
    paddingBottom: 40,
  },
  sectionTitle: {
    fontFamily: "Urbanist",
    fontSize: 24,
    fontWeight: "700",
    color: '#333',
    marginBottom: 20,
  },
  controls: { flexDirection: "row", alignItems: "center", marginTop: 12 },
  circleBtn: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 2,
    borderColor: "#1E4DB3",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: '#E4ECFF'
  },
  disabledBtn: {
    borderColor: "#cfd6e6",
    opacity: 0.5,
    backgroundColor: '#f5f5f5'
  },
  btnText: {
    fontFamily: "Urbanist",
    fontSize: 36,
    fontWeight: "300",
    color: '#1E4DB3'
  },
  amount: {
    fontFamily: "Urbanist",
    fontSize: 36,
    fontWeight: "800",
    marginHorizontal: 20,
    color: '#000',
    minWidth: 200,
    textAlign: 'center',
  },
  editChip: {
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#E4ECFF',
    borderWidth: 1,
    borderColor: '#1E4DB3'
  },
  editChipText: {
    fontFamily: "Urbanist",
    color: '#1E4DB3',
    fontWeight: "700",
    fontSize: 14
  },
  hint: {
    fontFamily: "Urbanist",
    color: "#8b94a2",
    marginTop: 12,
    fontSize: 14,
  },

  // --- Footer Styles ---
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 18,
    paddingHorizontal: 10,
    marginBottom: 20,
    marginTop: 'auto',
  },
  prevTxt: {
    fontFamily: "Urbanist",
    color: "#333",
    fontSize: 18,
    fontWeight: "600"
  },
  nextBtn: {
    backgroundColor: "#1E4DB3",
    paddingHorizontal: 25,
    paddingVertical: 14,
    borderRadius: 30,
    minWidth: 120,
    justifyContent: 'center',
    alignItems: 'center',
  },
  nextTxt: {
    fontFamily: "Urbanist",
    color: "#fff",
    fontWeight: "700",
    fontSize: 16
  },

  // --- Modal/Input Styles ---
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24
  },
  modalCard: {
    width: "100%",
    borderRadius: 16,
    backgroundColor: "#fff",
    padding: 20
  },
  modalTitle: {
    fontFamily: "Urbanist",
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 10,
    color: "#0D47A1"
  },
  input: {
    borderWidth: 1,
    borderColor: "#cfd6e6",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 18,
    fontFamily: "Urbanist",
  },
  modalActions: {
    marginTop: 14,
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10
  },
  modalBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  cancelBtn: {
    backgroundColor: "#f1f4fb",
  },
  saveBtn: {
    backgroundColor: "#1E4DB3",
  },
  modalBtnText: {
    color: "#fff",
    fontFamily: "Urbanist",
    fontWeight: "700",
  },
  modalBtnTextCancel: {
    color: "#0D47A1",
    fontFamily: "Urbanist",
    fontWeight: "700",
  },
  modalHint: {
    marginTop: 8,
    color: "#8b94a2",
    fontFamily: "Urbanist",
    fontSize: 12
  }
});
