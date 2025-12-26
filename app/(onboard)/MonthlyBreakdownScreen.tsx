// app/(onboard)/MonthlyBreakdownScreen.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import Slider from "@react-native-community/slider";
import { useEffect, useMemo, useRef, useState } from "react";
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

const monthNames = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December"
];

const DEFAULT_REVENUE_TARGET = 500000;

const TARGET_TEU_KEY = "targetTeu";
const TARGET_SPLIT_KEY = "targetSplitMonthly";

// ---------- formatting ----------
const NF = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const formatNumberIntl = (n?: number | null) =>
  n == null || Number.isNaN(n) ? "—" : NF.format(Math.round(n));
const formatCurrencyIntl = (n?: number | null) =>
  n == null || Number.isNaN(n) ? "—" : `$${NF.format(Math.round(n))}`;
// --------------------------------

// ensure percentages sum to 100
const normalizeToHundred = (arr: number[]) => {
  const sum = arr.reduce((a, b) => a + b, 0);
  if (sum === 100) return arr;

  const scaled = arr.map(v => Math.round((v / sum) * 100));
  const diff = 100 - scaled.reduce((a, b) => a + b, 0);
  if (diff !== 0) scaled[scaled.length - 1] += diff;
  return scaled;
};

export default function MonthlyBreakdownScreen({
  next,
  prev,
  step = 4,
  totalSteps = 6,
}: any) {
  const { get: authGet, put: authPut } = useAuthApi();
  const progress = (step / (totalSteps || 1)) * 100;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const initializedRef = useRef(false);

  const [percentages, setPercentages] = useState<number[]>(
    new Array(12).fill(8).map((v, i, a) =>
      i === a.length - 1 ? 100 - v * (a.length - 1) : v
    )
  );

  const [totalTeu, setTotalTeu] = useState(0);
  const [totalRevenue, setTotalRevenue] = useState(DEFAULT_REVENUE_TARGET);

  // ---------- derived ----------
  const teuByMonth = useMemo(() => {
    if (!totalTeu) return new Array(12).fill(0);
    const arr = percentages.map(p => Math.round((p / 100) * totalTeu));
    const diff = totalTeu - arr.reduce((s, v) => s + v, 0);
    if (diff !== 0) arr[arr.length - 1] += diff;
    return arr;
  }, [percentages, totalTeu]);

  const revenueByMonth = useMemo(() => {
    if (!totalRevenue) return new Array(12).fill(0);
    const arr = percentages.map(p => Math.round((p / 100) * totalRevenue));
    const diff = totalRevenue - arr.reduce((s, v) => s + v, 0);
    if (diff !== 0) arr[arr.length - 1] += diff;
    return arr;
  }, [percentages, totalRevenue]);
  // --------------------------------

  // ---------- init ----------
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    (async () => {
      setLoading(true);

      // load local TEU
      const raw = await AsyncStorage.getItem(TARGET_TEU_KEY);
      if (raw) setTotalTeu(Number(JSON.parse(raw)));

      // load revenue from API
      try {
        const resp = await authGet("preferences/targets");
        if (resp?.data?.target_revenue) {
          setTotalRevenue(Math.round(resp.data.target_revenue));
        }
      } catch {}

      setLoading(false);
    })();
  }, []);
  // --------------------------------

  // ---------- SAVE + NEXT ----------
  const saveAndNext = async () => {
    setSaving(true);
    try {
      const payload = normalizeToHundred(percentages);

      // 🔍 CONSOLE CHECK (requested)
      console.log("Saving Monthly Breakdown →", {
        percentages: payload,
        teuByMonth,
        revenueByMonth,
      });

      await authPut(
        "preferences/target-split-percentage?breakup_type=monthly",
        payload
      );

      await AsyncStorage.setItem(
        TARGET_SPLIT_KEY,
        JSON.stringify(payload)
      );

      console.log("Monthly breakdown saved ✅");
      next();
    } catch (err: any) {
      console.error("Failed to save monthly breakdown ❌", err);
      Alert.alert(
        "Save error",
        err?.response?.data?.message ||
          "Unable to save monthly breakdown. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };
  // --------------------------------

  if (loading) {
    return (
      <ImageBackground
        source={require("../../assets/images/background.png")}
        style={{ flex: 1 }}
        resizeMode="cover"
      >
        <SafeAreaView style={[styles.container, { backgroundColor: "transparent" }]}>
          <ActivityIndicator size="large" color="#1E4DB3" />
        </SafeAreaView>
      </ImageBackground>
    );
  }

  return (
    <ImageBackground
      source={require("../../assets/images/background.png")}
      style={{ flex: 1 }}
      resizeMode="cover"
    >
      <SafeAreaView style={[styles.container, { backgroundColor: "transparent" }]}>
        {/* Progress */}
        <View style={styles.progressBackground}>
          <View style={[styles.progressFill, { width: `${progress}%` }]} />
        </View>

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.avatar} />
          <Text style={styles.title}>
            Here is the monthly break down of your Volume and Revenue.
          </Text>
        </View>

        {/* List */}
        <FlatList
          data={monthNames.map((_, i) => i)}
          keyExtractor={(i) => String(i)}
          contentContainerStyle={{ paddingBottom: 30 }}
          renderItem={({ index }) => (
            <View style={styles.cardContainer}>
              <Text style={styles.cardMonth}>{monthNames[index]}</Text>

              <Slider
                minimumValue={0}
                maximumValue={100}
                step={1}
                value={percentages[index]}
                onValueChange={(v) => {
                  const nextArr = [...percentages];
                  nextArr[index] = Math.round(v);
                  setPercentages(nextArr);
                }}
              />

              <View style={styles.valuesRow}>
                <Text>{`${formatNumberIntl(teuByMonth[index])} TEUs`}</Text>
                <Text>{formatCurrencyIntl(revenueByMonth[index])}</Text>
              </View>
            </View>
          )}
        />

        {/* Footer */}
        <View style={styles.footer}>
          <TouchableOpacity onPress={prev}>
            <Text style={styles.prevTxt}>← Prev</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.nextBtn, saving && { opacity: 0.6 }]}
            onPress={saveAndNext}
            disabled={saving}
          >
            <Text style={styles.nextBtnText}>
              {saving ? "Saving..." : "Next →"}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20 },
  progressBackground: { height: 4, backgroundColor: "#e7eefb", borderRadius: 4 },
  progressFill: { height: 4, backgroundColor: "#1E4DB3" },

  header: { flexDirection: "row", alignItems: "center", marginBottom: 15 },
  avatar: { width: 50, height: 50, borderRadius: 28, backgroundColor: "#1E4DB3", marginRight: 15 },
  title: { fontSize: 15, fontWeight: "800", color: "#0D47A1", flex: 1 },

  cardContainer: {
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  cardMonth: { fontSize: 16, fontWeight: "700" },
  valuesRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 8 },

  footer: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 20, paddingBottom: 50 },
  prevTxt: { fontSize: 18, fontWeight: "600" },

  nextBtn: {
    backgroundColor: "#1E4DB3",
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 30,
    minWidth: 120,
    alignItems: "center",
  },
  nextBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
