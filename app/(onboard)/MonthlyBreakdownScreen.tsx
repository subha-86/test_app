// app/(onboard)/MonthlyBreakdownScreen.tsx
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
import { useAuthApi } from "../hooks/authApi";

const monthNames = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December"
];

const DEFAULT_WORKING_DAYS = 23;
const DEFAULT_REVENUE_TARGET = 500000;

const TARGET_TEU_KEY = "targetTeu";
const TARGET_SPLIT_KEY = "targetSplitMonthly";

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

interface MonthlyBreakdownScreenProps {
  next: () => void;
  prev: () => void;
  monthlyBreakdown: number[]; // TEUs array (12)
  setMonthlyBreakdown: (v: number[]) => void;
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

export default function MonthlyBreakdownScreen({
  next,
  prev,
  monthlyBreakdown,
  setMonthlyBreakdown,
  step = 4,
  totalSteps = 6,
}: MonthlyBreakdownScreenProps) {
  const { get: authGet, put: authPut } = useAuthApi();
  const progress = ((step) / (totalSteps || 1)) * 100;

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState(false);
  const initializedRef = useRef(false);

  // Always integers summing to 100
  const [percentages, setPercentages] = useState<number[]>(
    new Array(12).fill(8).map((v, i, a) =>
      i === a.length - 1 ? 100 - v * (a.length - 1) : v
    )
  );

  const [totalTeu, setTotalTeu] = useState<number>(0); // annual TEU
  const [totalRevenue, setTotalRevenue] = useState<number>(DEFAULT_REVENUE_TARGET); // annual revenue $
  const [serverBreakupType, setServerBreakupType] = useState<string | null>(null);

  // Debounce ref for AsyncStorage writes (to reduce IO on continuous slider updates)
  const persistDebounceRef = useRef<any>(null);

  // TEU per month from percentages & totalTeu
  const teuByMonth = useMemo(() => {
    if (!totalTeu) return new Array(12).fill(0);
    const arr = percentages.map(p => Math.round((p / 100) * totalTeu));
    const diff = totalTeu - arr.reduce((s, v) => s + v, 0);
    if (diff !== 0) arr[arr.length - 1] = Math.max(0, arr[arr.length - 1] + diff);
    return arr;
  }, [percentages, totalTeu]);

  // Revenue per month from percentages & totalRevenue
  const revenueByMonth = useMemo(() => {
    if (!totalRevenue) return new Array(12).fill(0);
    const arr = percentages.map(p => Math.round((p / 100) * totalRevenue));
    const diff = totalRevenue - arr.reduce((s, v) => s + v, 0);
    if (diff !== 0) arr[arr.length - 1] = Math.max(0, arr[arr.length - 1] + diff);
    return arr;
  }, [percentages, totalRevenue]);

  // persist local split (debounced)
  const persistLocalSplit = useCallback(async (arr: number[]) => {
    try {
      if (persistDebounceRef.current) {
        clearTimeout(persistDebounceRef.current);
        persistDebounceRef.current = null;
      }
      persistDebounceRef.current = setTimeout(() => {
        AsyncStorage.setItem(TARGET_SPLIT_KEY, JSON.stringify(arr)).catch((e) => {
          console.warn("Failed to persist target split locally:", e);
        });
        persistDebounceRef.current = null;
      }, 300) as unknown as number;
    } catch (err) {
      console.warn("Failed to schedule persist target split locally:", err);
    }
  }, []);

  // initialize once
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    let mounted = true;
    const initialize = async () => {
      setLoading(true);

      // 1) read target TEU (and try to get revenue from API)
      try {
        const localRaw = await AsyncStorage.getItem(TARGET_TEU_KEY);
        let localTargetTeu = 0;
        if (localRaw) {
          try { localTargetTeu = JSON.parse(localRaw) as number; } catch { localTargetTeu = Number(localRaw) || 0; }
        }
        if (!localTargetTeu && Array.isArray(monthlyBreakdown) && monthlyBreakdown.length === 12) {
          localTargetTeu = monthlyBreakdown.reduce((s, v) => s + v, 0);
        }
        if (mounted) setTotalTeu(localTargetTeu || 0);
      } catch (e) {
        console.warn("Failed to read target TEU from storage:", e);
      }

      // 2) fetch totals + server split
      let initialPercentages: number[] | null = null;
      try {
        // Fetch totals
        const totalsResp = await authGet<{ data?: {
          target_revenue?: number;
          target_teu?: number;
        }}>("preferences/targets");
        if (mounted) {
          const tr = totalsResp?.data?.target_revenue;
          const tt = totalsResp?.data?.target_teu;
          if (typeof tr === "number" && tr > 0) setTotalRevenue(Math.round(tr));
          if (typeof tt === "number" && tt > 0) setTotalTeu(Math.round(tt));
        }

        // Fetch split percentages
        const resp = await authGet<{
          data?: { breakup_type?: string; target_split?: { monthly?: number[]; quarterly?: number[] } };
        }>("preferences/target-split-percentage");

        if (!mounted) return;

        const monthly = resp?.data?.target_split?.monthly;
        if (Array.isArray(monthly) && monthly.length === 12) {
          // round and fix to exact 100
          let p = monthly.map(n => Math.round(n));
          const diff = 100 - p.reduce((a, b) => a + b, 0);
          if (diff !== 0) p[p.length - 1] = Math.min(100, Math.max(0, p[p.length - 1] + diff));
          initialPercentages = p;
          setServerBreakupType(resp.data?.breakup_type ?? null);
          await AsyncStorage.setItem(TARGET_SPLIT_KEY, JSON.stringify(p)).catch(() => {});
        }
      } catch (err) {
        console.warn("Fetching totals/split failed (will fallback):", err);
      }

      // 3) local cached split
      if (!initialPercentages) {
        try {
          const localSplitRaw = await AsyncStorage.getItem(TARGET_SPLIT_KEY);
          if (localSplitRaw) {
            const parsed = JSON.parse(localSplitRaw) as number[];
            if (Array.isArray(parsed) && parsed.length === 12) {
              let p = parsed.map(n => Math.round(n));
              const diff = 100 - p.reduce((a, b) => a + b, 0);
              if (diff !== 0) p[p.length - 1] = Math.min(100, Math.max(0, p[p.length - 1] + diff));
              initialPercentages = p;
            }
          }
        } catch (e) {
          console.warn("Local split fetch failed:", e);
        }
      }

      // 4) equal split fallback (already exact 100 by ctor)
      if (!initialPercentages) {
        initialPercentages = new Array(12).fill(8);
        initialPercentages[11] = 100 - initialPercentages.slice(0, 11).reduce((a, b) => a + b, 0);
        await AsyncStorage.setItem(TARGET_SPLIT_KEY, JSON.stringify(initialPercentages)).catch(() => {});
      }

      if (mounted && initialPercentages) {
        setPercentages(initialPercentages);
      }

      if (mounted) setLoading(false);
    };

    initialize();

    return () => { mounted = false; if (persistDebounceRef.current) { clearTimeout(persistDebounceRef.current); persistDebounceRef.current = null; } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authGet]);

  // update parent breakdown when percentages or totalTeu change
  useEffect(() => {
    if (!totalTeu) {
      const parentSum = Array.isArray(monthlyBreakdown) ? monthlyBreakdown.reduce((s, v) => s + v, 0) : 0;
      if (parentSum === 0) {
        const zeros = new Array(12).fill(0);
        if (!arraysEqual(monthlyBreakdown, zeros)) {
          setMonthlyBreakdown(zeros);
        }
      }
      return;
    }

    const arr = percentages.map(p => Math.round((p / 100) * totalTeu));
    const diff = totalTeu - arr.reduce((s, v) => s + v, 0);
    if (diff !== 0) arr[arr.length - 1] = Math.max(0, arr[arr.length - 1] + diff);

    if (!arraysEqual(arr, monthlyBreakdown)) {
      setMonthlyBreakdown(arr);
    }
  }, [percentages, totalTeu, setMonthlyBreakdown]);

  // --- improved distribution so sum stays 100 on every change ---
  const updatePercentageBalanced = useCallback((index: number, rawValue: number) => {
    setPercentages(prev => {
      const next = [...prev];

      const newVal = Math.min(100, Math.max(0, Math.round(rawValue)));
      const oldVal = next[index];
      const delta = newVal - oldVal;

      if (delta === 0) return next;

      next[index] = newVal;

      const totalToDistribute = -delta;
      const othersIdx = next.map((_, i) => i).filter(i => i !== index);
      if (othersIdx.length === 0) return next;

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
        console.error("Critical error: Split sum is not 100 after balancing:", finalSum, { prev, next, index, newVal });
        const scaled = next.map(n => Math.round((n / finalSum) * 100));
        const diff = 100 - scaled.reduce((a, b) => a + b, 0);
        if (diff !== 0) scaled[scaled.length - 1] += diff;
        AsyncStorage.setItem(TARGET_SPLIT_KEY, JSON.stringify(scaled)).catch(() => {});
        return scaled;
      }

      persistLocalSplit(next);
      return next;
    });
  }, [persistLocalSplit]);

  const sumPercent = useMemo(() => percentages.reduce((s, v) => s + v, 0), [percentages]);

  const saveAndProceed = useCallback(async (payloadPercentages?: number[]) => {
    setSaving(true);
    try {
      const payload = payloadPercentages ?? percentages;
      const path = `preferences/target-split-percentage?breakup_type=monthly`;
      await authPut(path, payload);
      await AsyncStorage.setItem(TARGET_SPLIT_KEY, JSON.stringify(payload)).catch(() => {});
      next();
    } catch (err: any) {
      console.error("Failed to save monthly split:", err);
      const serverMsg =
        err?.response?.data?.data?.message ||
        err?.response?.data?.error_message ||
        err?.message ||
        "Could not save monthly split. Please try again.";
      Alert.alert("Save error", serverMsg);
    } finally {
      setSaving(false);
    }
  }, [authPut, next, percentages]);

  const onNext = useCallback(async () => {
    if (sumPercent !== 100) {
      const scaled = percentages.map(p => Math.round((p / sumPercent) * 100));
      const diff = 100 - scaled.reduce((a, b) => a + b, 0);
      if (diff !== 0) scaled[scaled.length - 1] += diff;
      setPercentages(scaled);
      await saveAndProceed(scaled);
      return;
    }
    await saveAndProceed();
  }, [percentages, saveAndProceed, sumPercent]);

  // Row renderer
  const renderRow = useCallback(({ item, index }: { item: number; index: number }) => {
    const pct = percentages[index] ?? 0;
    const teu = teuByMonth[index] ?? 0;
    const rev = revenueByMonth[index] ?? 0;

    return (
      <View style={styles.cardContainer}>
        <View style={styles.cardTopRow}>
          <Text style={styles.cardMonth}>{monthNames[index]}</Text>
          <Text style={styles.cardWorkingDays}>{`${DEFAULT_WORKING_DAYS} working days`}</Text>
        </View>

        {/* per-card instruction removed - moved to common top area */}

        <View style={styles.sliderSection}>
          <View style={styles.sliderHeader}>
            <Text style={styles.sliderLabel}>Allocation</Text>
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

          <View style={styles.valuesRow}>
            <Text style={styles.valueChip}>{`${formatNumberIntl(teu)} TEUs`}</Text>
            <Text style={styles.valueChip}>{`${formatCurrencyIntl(rev)}`}</Text>
          </View>
        </View>
      </View>
    );
  }, [percentages, teuByMonth, revenueByMonth, sumPercent, totalTeu, totalRevenue, updatePercentageBalanced]);

  // Loading UI
  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.progressBackground}>
          <View style={[styles.progressFill, { width: `${progress}%` }]} />
        </View>

        <View style={styles.header}>
          <View style={styles.avatar} />
          <Text style={styles.title}>
            Here is the monthly break down of your Volume and Revenue.
          </Text>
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

  // Main UI
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.progressBackground}>
        <View style={[styles.progressFill, { width: `${progress}%` }]} />
      </View>

      <View style={styles.contentArea}>
        <View style={styles.header}>
          <View style={styles.avatar} />
          <Text style={styles.title}>
            Here is the monthly break down of your Volume and Revenue.
          </Text>
        </View>

        {/* ---------- COMMON / TOP SUMMARY (single copy) ---------- */}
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
            <Text style={styles.metaValue}>{formatCurrencyIntl(totalRevenue)}</Text>
          </View>
        </View>

        {/* ---------- COMMON / INSTRUCTION (moved out of cards) ---------- */}
        <View style={styles.commonInstruction}>
          <Text style={styles.instructionText}>
            Move the slider to allocate this month's share. We'll recalc TEUs and Revenue automatically.
          </Text>
        </View>
        {/* --------------------------------------------------------- */}

        <FlatList
          data={monthNames.map((_, i) => i)}
          keyExtractor={(_, idx) => String(idx)}
          style={styles.list}
          renderItem={renderRow}
          contentContainerStyle={{ paddingBottom: 24 }}
          initialNumToRender={6}
        />
      </View>

      <View style={styles.footer}>
        <TouchableOpacity onPress={prev}>
          <Text style={styles.prevTxt}>← Prev</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.nextBtn} onPress={onNext} disabled={saving}>
          <Text style={styles.nextTxt}>{saving ? "Saving..." : "Next →"}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: "#fff",
    justifyContent: "space-between",
  },
  progressBackground: {
    height: 4,
    width: "100%",
    backgroundColor: "#e7eefb",
    borderRadius: 4,
    marginBottom: 20,
  },
  progressFill: {
    height: 4,
    backgroundColor: "#1E4DB3",
    borderRadius: 4,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
    width: "100%",
    paddingHorizontal: 10,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#1E4DB3",
    marginRight: 15,
  },
  title: {
    fontFamily: "Urbanist",
    fontSize: 20,
    fontWeight: "800",
    flex: 1,
    textAlign: "left",
    color: "#0D47A1",
  },
  contentArea: {
    flex: 1,
  },
  // top summary styles
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 4,
    marginBottom: 8,
    marginTop: 6,
    alignItems: "center",
  },
  metaLabel: { fontSize: 12, color: "#7b8b97" },
  metaValue: { fontSize: 16, fontWeight: "800", color: "#15314a" },

  // common instruction style
  commonInstruction: {
    paddingVertical: 8,
    marginBottom: 8,
  },
  instructionText: {
    color: "#6f7f8f",
    fontSize: 13,
  },

  metaText: { fontFamily: "Urbanist", color: "#707885", fontSize: 14 },
  list: { flex: 1, marginTop: 10 },

  cardContainer: {
    borderWidth: 1,
    borderColor: "#e4ecff",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingTop: 16,
    marginBottom: 16,
  },
  cardTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  cardMonth: { fontFamily: "Urbanist", fontWeight: "700", fontSize: 16 },
  cardWorkingDays: { fontFamily: "Urbanist", color: "#9aa0b0", fontSize: 14 },

  sliderSection: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#f0f0f0" },
  sliderHeader: { flexDirection: "row", justifyContent: "space-between", marginBottom: 5 },
  sliderLabel: { fontFamily: "Urbanist", fontWeight: "700", fontSize: 16, color: "#0D47A1" },
  sliderTotalLabel: { fontFamily: "Urbanist", fontSize: 12, color: "#9aa0b0" },
  sliderRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sliderStyle: { flex: 1, height: 20 },
  sliderValueText: { fontFamily: "Urbanist", marginLeft: 10, fontWeight: "700", fontSize: 14, width: 60, textAlign: "right" },

  valuesRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 8 },
  valueChip: {
    borderWidth: 1, borderColor: "#e4ecff", borderRadius: 16,
    paddingHorizontal: 10, paddingVertical: 6, fontFamily: "Urbanist",
    fontSize: 12, color: "#0D47A1",
  },

  footer: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 18, paddingHorizontal: 10 },
  prevTxt: { fontFamily: "Urbanist", color: "#333", fontSize: 18, fontWeight: "600" },
  nextBtn: { backgroundColor: "#1E4DB3", paddingHorizontal: 25, paddingVertical: 14, borderRadius: 30, minWidth: 120, justifyContent: "center", alignItems: "center" },
  nextTxt: { fontFamily: "Urbanist", color: "#fff", fontWeight: "700", fontSize: 16 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
});
