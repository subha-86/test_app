// app/(onboard)/QuarterlyBreakdownScreen.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import Slider from "@react-native-community/slider";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuthApi } from "../hooks/authApi"; // adjust relative path if needed

const QUARTER_NAMES = ["Q1 (Jan-Mar)", "Q2 (Apr-Jun)", "Q3 (Jul-Sep)", "Q4 (Oct-Dec)"];
const DEFAULT_WORKING_DAYS = 63;
const DEFAULT_TOTAL_REVENUE = 1500000;

const TARGET_TEU_KEY = "targetTeu";
const TARGET_SPLIT_QUARTERLY_KEY = "targetSplitQuarterly";

// ---------------- Number formatting helper ----------------
const NF = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const formatNumberIntl = (n?: number | null) => {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return NF.format(Math.round(n));
};
const formatCurrencyIntl = (n?: number | null) => {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return `$${NF.format(Math.round(n))}`;
};
// ---------------------------------------------------------

interface QuarterlyBreakdownScreenProps {
  next: () => void;
  prev: () => void;
  quarterlyBreakdown: number[]; // TEU values for 4 quarters (managed by parent)
  setQuarterlyBreakdown: (v: number[]) => void;
  step?: number;
  totalSteps?: number;
}

// helper: shallow numeric array equality
const arraysEqual = (a?: number[], b?: number[]) => {
  if (!Array.isArray(a) || !Array.isArray(b)) return false;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
};

export default function QuarterlyBreakdownScreen({
  next,
  prev,
  quarterlyBreakdown,
  setQuarterlyBreakdown,
  step = 5,
  totalSteps = 8,
}: QuarterlyBreakdownScreenProps) {
  const { get: authGet, put: authPut } = useAuthApi();
  const progress = ((step) / (totalSteps || 1)) * 100;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Percentages (4 items) sum to 100
  const [percentages, setPercentages] = useState<number[]>([25, 25, 25, 25]);

  // total annual TEU target (derived from parent fallback or storage)
  const [totalTeu, setTotalTeu] = useState<number>(() => {
    if (Array.isArray(quarterlyBreakdown) && quarterlyBreakdown.length === 4) {
      return quarterlyBreakdown.reduce((s, v) => s + v, 0);
    }
    return 0;
  });

  const initializedRef = useRef(false);
  const persistDebounceRef = useRef<any>(null);

  // Derived TEU per quarter
  const teuByQuarter = useMemo(() => {
    if (!totalTeu) return new Array(4).fill(0);
    const arr = percentages.map((p) => Math.round((p / 100) * totalTeu));
    const diff = totalTeu - arr.reduce((s, v) => s + v, 0);
    if (diff !== 0) arr[arr.length - 1] = Math.max(0, arr[arr.length - 1] + diff);
    return arr;
  }, [percentages, totalTeu]);

  // Persist (debounced) helper
  const persistLocalSplit = useCallback(async (arr: number[]) => {
    try {
      if (persistDebounceRef.current) {
        clearTimeout(persistDebounceRef.current);
        persistDebounceRef.current = null;
      }
      persistDebounceRef.current = setTimeout(() => {
        AsyncStorage.setItem(TARGET_SPLIT_QUARTERLY_KEY, JSON.stringify(arr)).catch((e) => {
          console.warn("Failed to persist quarterly split locally:", e);
        });
        persistDebounceRef.current = null;
      }, 300) as unknown as number;
    } catch (err) {
      console.warn("Failed to schedule persist quarterly split locally:", err);
    }
  }, []);

  // Initialization: load totals + split from server/local/fallback
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    let mounted = true;
    const initialize = async () => {
      setLoading(true);

      // 1) Load total TEU
      try {
        const raw = await AsyncStorage.getItem(TARGET_TEU_KEY);
        let localTarget = 0;
        if (raw) {
          try { localTarget = JSON.parse(raw) as number; } catch { localTarget = Number(raw) || 0; }
        }
        // fallback to parent's breakdown if provided
        if (!localTarget && Array.isArray(quarterlyBreakdown) && quarterlyBreakdown.length === 4) {
          localTarget = quarterlyBreakdown.reduce((s, v) => s + v, 0);
        }
        if (mounted) setTotalTeu(localTarget || 0);
      } catch (e) {
        console.warn("Failed reading target TEU:", e);
      }

      // 2) Try server fetch for split percentages
      let initialPercentages: number[] | null = null;
      try {
        const resp = await authGet<{ data?: { target_split?: { quarterly?: number[] } } }>("preferences/target-split-percentage");
        if (!mounted) return;
        const quarterly = resp?.data?.target_split?.quarterly;
        if (Array.isArray(quarterly) && quarterly.length === 4) {
          initialPercentages = quarterly.map((n) => Math.round(n));
          await persistLocalSplit(initialPercentages);
        }
      } catch (err) {
        console.warn("Server quarterly split fetch failed, will fallback:", err);
      }

      // 3) Try local cache
      if (!initialPercentages) {
        try {
          const raw = await AsyncStorage.getItem(TARGET_SPLIT_QUARTERLY_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as number[];
            if (Array.isArray(parsed) && parsed.length === 4) {
              initialPercentages = parsed.map((n) => Math.round(n));
            }
          }
        } catch (e) {
          console.warn("Failed reading local quarterly split:", e);
        }
      }

      // 4) Fallback equal split
      if (!initialPercentages) {
        initialPercentages = [25, 25, 25, 25];
        await persistLocalSplit(initialPercentages);
      }

      if (mounted && initialPercentages) {
        setPercentages(initialPercentages);
      }

      if (mounted) setLoading(false);
    };

    initialize();

    return () => {
      mounted = false;
      if (persistDebounceRef.current) { clearTimeout(persistDebounceRef.current); persistDebounceRef.current = null; }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authGet]);

  // Update parent only when computed array differs (avoids loops)
  useEffect(() => {
    if (!totalTeu) {
      const zeros = [0, 0, 0, 0];
      if (!arraysEqual(quarterlyBreakdown, zeros)) setQuarterlyBreakdown(zeros);
      return;
    }
    const arr = percentages.map((p) => Math.round((p / 100) * totalTeu));
    const diff = totalTeu - arr.reduce((s, v) => s + v, 0);
    if (diff !== 0) arr[arr.length - 1] = Math.max(0, arr[arr.length - 1] + diff);

    if (!arraysEqual(arr, quarterlyBreakdown)) {
      setQuarterlyBreakdown(arr);
    }
    // intentionally omit quarterlyBreakdown from deps to avoid immediate loop; run when percentages/total change
  }, [percentages, totalTeu, setQuarterlyBreakdown]);

  // --- improved distribution so sum stays 100 on every change (same algorithm as monthly) ---
  const updatePercentageBalanced = useCallback((index: number, rawValue: number) => {
    setPercentages(prev => {
      const next = [...prev];

      // clamp new value
      const newVal = Math.min(100, Math.max(0, Math.round(rawValue)));
      const oldVal = next[index];
      const delta = newVal - oldVal;
      if (delta === 0) return next;

      next[index] = newVal;
      const othersIdx = next.map((_, i) => i).filter(i => i !== index);
      if (othersIdx.length === 0) return next;

      const totalToDistribute = -delta;
      const totalOthersPrev = prev.reduce((sum, v, i) => (i !== index ? sum + v : sum), 0);

      let currentSum = newVal;

      if (totalOthersPrev === 0) {
        const countOthers = othersIdx.length;
        const base = Math.trunc(totalToDistribute / countOthers);
        let remainder = totalToDistribute - base * countOthers;
        for (const j of othersIdx) {
          let candidate = prev[j] + base;
          if (remainder !== 0) {
            candidate += (remainder > 0 ? 1 : -1);
            remainder += (remainder > 0 ? -1 : 1);
          }
          const clamped = Math.min(100, Math.max(0, Math.round(candidate)));
          next[j] = clamped;
          currentSum += clamped;
        }
      } else {
        const floatShares = othersIdx.map(j => ({ j, share: (prev[j] / totalOthersPrev) * totalToDistribute }));
        for (const item of floatShares) {
          const j = item.j;
          const share = Math.round(item.share);
          const candidate = prev[j] + share;
          const clamped = Math.min(100, Math.max(0, candidate));
          next[j] = clamped;
          currentSum += clamped;
        }
      }

      // residue fix
      let finalFix = 100 - currentSum;
      if (finalFix !== 0) {
        for (let k = othersIdx.length - 1; finalFix !== 0 && k >= 0; k--) {
          const j = othersIdx[k];
          if (finalFix > 0) {
            const allowed = Math.min(100 - next[j], finalFix);
            if (allowed > 0) {
              next[j] = next[j] + allowed;
              finalFix -= allowed;
            }
          } else {
            const allowed = Math.max(-next[j], finalFix);
            if (allowed < 0) {
              next[j] = next[j] + allowed;
              finalFix -= allowed;
            }
          }
        }
      }

      const finalSum = next.reduce((s, v) => s + v, 0);
      if (finalSum !== 100) {
        console.error("Critical error: quarterly split sum not 100:", finalSum, { prev, next, index, newVal });
        const scaled = next.map(n => Math.round((n / finalSum) * 100));
        const diff = 100 - scaled.reduce((a, b) => a + b, 0);
        if (diff !== 0) scaled[scaled.length - 1] += diff;
        AsyncStorage.setItem(TARGET_SPLIT_QUARTERLY_KEY, JSON.stringify(scaled)).catch(() => {});
        return scaled;
      }

      // persist
      persistLocalSplit(next);
      return next;
    });
  }, [persistLocalSplit]);

  const sumPercent = useMemo(() => percentages.reduce((s, v) => s + v, 0), [percentages]);

  // Normalize function to scale to 100
  const normalizeTo100 = useCallback(() => {
    const s = percentages.reduce((a, b) => a + b, 0) || 1;
    const scaled = percentages.map((p) => Math.round((p / s) * 100));
    const diff = 100 - scaled.reduce((a, b) => a + b, 0);
    if (diff !== 0) scaled[scaled.length - 1] += diff;
    setPercentages(scaled);
    persistLocalSplit(scaled);
  }, [percentages, persistLocalSplit]);

  // Save to backend
  const saveAndProceed = useCallback(async () => {
    setSaving(true);
    try {
      const path = `preferences/target-split-percentage?breakup_type=quarterly`;
      await authPut(path, percentages);
      await persistLocalSplit(percentages);
      next();
    } catch (err: any) {
      console.error("Failed to save quarterly split:", err);
      const serverMsg =
        err?.response?.data?.data?.message ||
        err?.response?.data?.error_message ||
        err?.message ||
        "Could not save quarterly split. Please try again.";
      Alert.alert("Save error", serverMsg);
    } finally {
      setSaving(false);
    }
  }, [authPut, next, persistLocalSplit, percentages]);

  const onNext = useCallback(async () => {
    if (sumPercent !== 100) {
      Alert.alert(
        "Split must total 100%",
        `Current total is ${sumPercent}%. Auto-normalize to 100% or adjust manually?`,
        [
          { text: "Adjust manually", style: "cancel" },
          {
            text: "Auto-normalize",
            onPress: async () => {
              normalizeTo100();
              // small timeout to allow the state to settle before saving
              setTimeout(async () => { await saveAndProceed(); }, 50);
            },
          },
        ]
      );
      return;
    }
    await saveAndProceed();
  }, [sumPercent, normalizeTo100, saveAndProceed]);

  // Row renderer
  const renderRow = useCallback(({ item: index }: { item: number }) => {
    const pct = percentages[index] ?? 0;
    const teu = teuByQuarter[index] ?? 0;
    const revenue = Math.round((teu / (totalTeu || 1)) * DEFAULT_TOTAL_REVENUE);

    return (
      <View style={styles.cardContainer}>
        <View style={styles.cardTopRow}>
          <Text style={styles.cardMonth}>{QUARTER_NAMES[index]}</Text>
          <Text style={styles.cardWorkingDays}>{`${DEFAULT_WORKING_DAYS} working days`}</Text>
        </View>

        <View style={styles.sliderSection}>
          <View style={styles.sliderHeader}>
            <Text style={styles.sliderLabel}>Volume %</Text>
            <Text style={styles.sliderTotalLabel}>% of total</Text>
          </View>

          <View style={styles.sliderRow}>
            <Slider
              minimumValue={0}
              maximumValue={100}
              step={1}
              value={pct}
              onValueChange={(val) => updatePercentageBalanced(index, val)}
              minimumTrackTintColor="#1E4DB3"
              maximumTrackTintColor="#CCD3E5"
              thumbTintColor="#1E4DB3"
              style={styles.sliderStyle}
            />
            <Text style={styles.sliderValueText}>{`${pct}%`}</Text>
          </View>

          <View style={styles.derivedRow}>
            <Text style={styles.derivedNote}>TEUs: {formatNumberIntl(teu)}</Text>
            <Text style={styles.derivedNote}>Revenue: {formatCurrencyIntl(revenue)}</Text>
          </View>
        </View>
      </View>
    );
  }, [percentages, teuByQuarter, totalTeu, updatePercentageBalanced]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        {/* Progress Bar Skeleton */}
        <View style={styles.progressBackground}>
          <View style={[styles.progressFill, { width: `${progress}%` }]} />
        </View>

        <View style={styles.header}>
          <View style={styles.avatar} />
          <Text style={styles.title}>Here is the quarterly break down of your Volume and Revenue.</Text>
        </View>

        <View style={styles.center}>
          <ActivityIndicator size="large" color="#1E4DB3" />
        </View>

        <View style={styles.footer}>
          <TouchableOpacity onPress={prev}><Text style={styles.prevTxt}>← Prev</Text></TouchableOpacity>
          <View style={[styles.nextBtn, { opacity: 0.6 }]}><Text style={styles.nextTxt}>Next →</Text></View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Progress Bar */}
      <View style={styles.progressBackground}>
        <View style={[styles.progressFill, { width: `${progress}%` }]} />
      </View>

      <View style={styles.contentArea}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.avatar} />
          <Text style={styles.title}>Here is the quarterly break down of your Volume and Revenue.</Text>
        </View>

        {/* ---------- COMMON / TOP SUMMARY ---------- */}
        <View style={styles.metaRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.metaLabel}>Split sum</Text>
            <Text style={styles.metaValue}>{`${sumPercent}%`}</Text>
          </View>

          <View style={{ flex: 1, alignItems: "center" }}>
            <Text style={styles.metaLabel}>Total target TEU</Text>
            <Text style={styles.metaValue}>{formatNumberIntl(totalTeu)}</Text>
          </View>

          <View style={{ flex: 1, alignItems: "flex-end" }}>
            <Text style={styles.metaLabel}>Total revenue</Text>
            <Text style={styles.metaValue}>{formatCurrencyIntl(Math.round((totalTeu || 0) / (totalTeu || 1) * DEFAULT_TOTAL_REVENUE))}</Text>
          </View>
        </View>

        {/* ---------- COMMON / INSTRUCTION ---------- */}
        <View style={styles.commonInstruction}>
          <Text style={styles.instructionText}>
            Move the slider to allocate this quarter's share. We'll recalc TEUs and Revenue automatically.
          </Text>
        </View>

        <FlatList
          data={[0, 1, 2, 3]}
          keyExtractor={(i) => String(i)}
          renderItem={renderRow}
          contentContainerStyle={{ paddingBottom: 24 }}
          style={styles.list}
        />
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <TouchableOpacity onPress={prev}><Text style={styles.prevTxt}>← Prev</Text></TouchableOpacity>

        <TouchableOpacity style={styles.nextBtn} onPress={onNext} disabled={saving}>
          <Text style={styles.nextTxt}>{saving ? "Saving..." : "Next →"}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: "#fff", justifyContent: "space-between" },
  progressBackground: { height: 4, width: "100%", backgroundColor: "#e7eefb", borderRadius: 4, marginBottom: 20 },
  progressFill: { height: 4, backgroundColor: "#1E4DB3", borderRadius: 4 },
  header: { flexDirection: "row", alignItems: "center", marginBottom: 6, width: "100%", paddingHorizontal: 10 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: "#1E4DB3", marginRight: 15 },
  title: { fontFamily: "Urbanist", fontSize: 20, fontWeight: "800", flex: 1, textAlign: "left", color: "#0D47A1" },
  contentArea: { flex: 1 },

  // top summary
  metaRow: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 4, marginBottom: 8, marginTop: 6, alignItems: "center" },
  metaLabel: { fontSize: 12, color: "#7b8b97" },
  metaValue: { fontSize: 16, fontWeight: "800", color: "#15314a" },

  commonInstruction: { paddingVertical: 8, marginBottom: 8 },
  instructionText: { color: "#6f7f8f", fontSize: 13 },

  list: { flex: 1, marginTop: 10 },
  cardContainer: { borderWidth: 1, borderColor: "#e4ecff", borderRadius: 12, paddingHorizontal: 16, paddingTop: 16, marginBottom: 16 },
  cardTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  cardMonth: { fontFamily: "Urbanist", fontWeight: "700", fontSize: 16 },
  cardWorkingDays: { fontFamily: "Urbanist", color: "#9aa0b0", fontSize: 14 },
  sliderSection: { paddingVertical: 10 },
  sliderHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 5 },
  sliderLabel: { fontFamily: "Urbanist", fontWeight: "700", fontSize: 16, color: "#0D47A1" },
  sliderTotalLabel: { fontFamily: "Urbanist", fontSize: 14, color: "#9aa0b0" },
  sliderRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sliderStyle: { flex: 1, height: 20 },
  sliderValueText: { fontFamily: "Urbanist", marginLeft: 10, fontWeight: "700", fontSize: 14, width: 50, textAlign: "right" },
  derivedRow: { marginTop: 8, flexDirection: "row", justifyContent: "space-between" },
  derivedNote: { fontFamily: "Urbanist", color: "#707885", fontSize: 13 },

  footer: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 18, paddingHorizontal: 10 },
  prevTxt: { fontFamily: "Urbanist", color: "#333", fontSize: 18, fontWeight: "600" },
  nextBtn: { backgroundColor: "#1E4DB3", paddingHorizontal: 25, paddingVertical: 14, borderRadius: 30, minWidth: 120, justifyContent: "center", alignItems: "center" },
  nextTxt: { fontFamily: "Urbanist", color: "#fff", fontWeight: "700", fontSize: 16 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
});
