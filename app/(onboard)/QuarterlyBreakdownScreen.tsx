// app/(onboard)/QuarterlyBreakdownScreen.tsx

import AsyncStorage from "@react-native-async-storage/async-storage";
import Slider from "@react-native-community/slider";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  ImageBackground,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuthApi } from "../hooks/authApi";

const QUARTER_NAMES = ["Q1 (Jan-Mar)", "Q2 (Apr-Jun)", "Q3 (Jul-Sep)", "Q4 (Oct-Dec)"];
const DEFAULT_WORKING_DAYS = 63;
const DEFAULT_TOTAL_REVENUE = 1_500_000;

const TARGET_TEU_KEY = "targetTeu";
const TARGET_SPLIT_QUARTERLY_KEY = "targetSplitQuarterly";

// ---------- formatters ----------
const NF = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const formatNumber = (n?: number | null) =>
  n === null || n === undefined || Number.isNaN(n) ? "—" : NF.format(Math.round(n));
const formatCurrency = (n?: number | null) =>
  n === null || n === undefined || Number.isNaN(n) ? "—" : `$${NF.format(Math.round(n))}`;
// --------------------------------

interface Props {
  next: () => void;
  prev: () => void;
  quarterlyBreakdown: number[];
  setQuarterlyBreakdown: (v: number[]) => void;
  step?: number;
  totalSteps?: number;
}

export default function QuarterlyBreakdownScreen({
  next,
  prev,
  quarterlyBreakdown,
  setQuarterlyBreakdown,
  step = 5,
  totalSteps = 8,
}: Props) {
  const { get: authGet, put: authPut } = useAuthApi();
  const progress = (step / totalSteps) * 100;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [percentages, setPercentages] = useState<number[]>([25, 25, 25, 25]);
  const [totalTeu, setTotalTeu] = useState(0);

  const initializedRef = useRef(false);
  const debounceRef = useRef<any>(null);

  // ---------- derived TEU per quarter ----------
  const teuByQuarter = useMemo(() => {
    if (!totalTeu) return [0, 0, 0, 0];
    const arr = percentages.map((p) => Math.round((p / 100) * totalTeu));
    const diff = totalTeu - arr.reduce((a, b) => a + b, 0);
    if (diff !== 0) arr[3] += diff;
    return arr;
  }, [percentages, totalTeu]);

  // ---------- persist local (debounced) ----------
  const persistLocal = useCallback((vals: number[]) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      AsyncStorage.setItem(TARGET_SPLIT_QUARTERLY_KEY, JSON.stringify(vals)).catch(() => {});
    }, 300);
  }, []);

  // ---------- initialization ----------
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    (async () => {
      setLoading(true);

      // total TEU
      try {
        const raw = await AsyncStorage.getItem(TARGET_TEU_KEY);
        if (raw) setTotalTeu(JSON.parse(raw));
      } catch {}

      // server split
      let initial: number[] | null = null;
      try {
        const resp = await authGet<{ data?: { target_split?: { quarterly?: number[] } } }>(
          "preferences/target-split-percentage"
        );
        const q = resp?.data?.target_split?.quarterly;
        if (Array.isArray(q) && q.length === 4) {
          initial = q.map((n) => Math.round(n));
          persistLocal(initial);
        }
      } catch {}

      // local fallback
      if (!initial) {
        try {
          const raw = await AsyncStorage.getItem(TARGET_SPLIT_QUARTERLY_KEY);
          if (raw) initial = JSON.parse(raw);
        } catch {}
      }

      setPercentages(initial && initial.length === 4 ? initial : [25, 25, 25, 25]);
      setLoading(false);
    })();

    return () => debounceRef.current && clearTimeout(debounceRef.current);
  }, [authGet, persistLocal]);

  // ---------- balanced slider update ----------
  const updatePct = (index: number, value: number) => {
    setPercentages((prev) => {
      const next = [...prev];
      const newVal = Math.round(value);
      const delta = newVal - next[index];
      next[index] = newVal;

      const others = next.map((_, i) => i).filter((i) => i !== index);
      let remaining = -delta;

      for (const i of others) {
        const adj = Math.round(remaining / others.length);
        next[i] = Math.max(0, Math.min(100, next[i] + adj));
        remaining -= adj;
      }

      const sum = next.reduce((a, b) => a + b, 0);
      if (sum !== 100) next[3] += 100 - sum;

      persistLocal(next);
      return next;
    });
  };

  // ---------- save ----------
  const onNext = async () => {
    if (percentages.reduce((a, b) => a + b, 0) !== 100) {
      Alert.alert("Split must equal 100%");
      return;
    }

    setSaving(true);
    try {
      await authPut("preferences/target-split-percentage?breakup_type=quarterly", percentages);
      next();
    } catch {
      Alert.alert("Save error", "Could not save quarterly breakdown");
    } finally {
      setSaving(false);
    }
  };

  // ---------- row ----------
  const renderRow = ({ item: index }: { item: number }) => {
    const pct = percentages[index];
    const teu = teuByQuarter[index];
    const revenue = Math.round((teu / (totalTeu || 1)) * DEFAULT_TOTAL_REVENUE);

    return (
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <Text style={styles.cardTitle}>{QUARTER_NAMES[index]}</Text>
          <Text style={styles.cardSub}>{DEFAULT_WORKING_DAYS} working days</Text>
        </View>

        <Slider
          minimumValue={0}
          maximumValue={100}
          step={1}
          value={pct}
          onValueChange={(v) => updatePct(index, v)}
          minimumTrackTintColor="#1E4DB3"
          maximumTrackTintColor="#CCD3E5"
          thumbTintColor="#1E4DB3"
        />

        <View style={styles.cardBottom}>
          <Text style={styles.cardNote}>TEUs: {formatNumber(teu)}</Text>
          <Text style={styles.cardNote}>Revenue: {formatCurrency(revenue)}</Text>
        </View>
      </View>
    );
  };

  return (
    <ImageBackground source={require("../../assets/images/background.png")} style={{ flex: 1 }}>
      <SafeAreaView style={styles.container}>
        {/* Progress */}
        <View style={styles.progressBg}>
          <View style={[styles.progressFill, { width: `${progress}%` }]} />
        </View>

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.avatar} />
          <Text style={styles.title}>
            Here is the quarterly break down of your Volume and Revenue.
          </Text>
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color="#1E4DB3" />
          </View>
        ) : (
          <FlatList data={[0, 1, 2, 3]} renderItem={renderRow} keyExtractor={(i) => String(i)} />
        )}

        {/* Footer */}
        <View style={styles.footer}>
          <TouchableOpacity onPress={prev}>
            <Text style={styles.prevTxt}>← Prev</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.nextBtn} onPress={onNext} disabled={saving}>
            <Text style={styles.nextTxt}>{saving ? "Saving..." : "Next →"}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

// ---------- styles ----------
const styles = StyleSheet.create({
  container: { flex: 1, padding: 20 },
  progressBg: { height: 4, backgroundColor: "#e7eefb", borderRadius: 4 },
  progressFill: { height: 4, backgroundColor: "#1E4DB3" },

  header: { flexDirection: "row", alignItems: "center", marginVertical: 20 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: "#fcfdff", marginRight: 15 },
  title: { fontSize: 20, fontWeight: "800", color: "#0D47A1", flex: 1 },

  card: { backgroundColor: "rgba(255,255,255,0.9)", borderRadius: 12, padding: 16, marginBottom: 16 },
  cardTop: { flexDirection: "row", justifyContent: "space-between" },
  cardTitle: { fontWeight: "700", fontSize: 16 },
  cardSub: { color: "#9aa0b0" },
  cardBottom: { flexDirection: "row", justifyContent: "space-between", marginTop: 8 },
  cardNote: { color: "#707885" },

  footer: { flexDirection: "row", justifyContent: "space-between", paddingBottom: 50 },
  prevTxt: { fontSize: 18, fontWeight: "600" },
  nextBtn: { backgroundColor: "#1E4DB3", padding: 14, borderRadius: 30 },
  nextTxt: { color: "#fff", fontWeight: "700" },

  center: { flex: 1, justifyContent: "center", alignItems: "center" },
});
