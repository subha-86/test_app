import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  ImageBackground,
  NativeScrollEvent,
  NativeSyntheticEvent,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuthApi } from "../hooks/authApi";

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December"
];

const MONTH_ROW_HEIGHT = 68;
const VISIBLE_ROWS = 5;
const LIST_HEIGHT = MONTH_ROW_HEIGHT * VISIBLE_ROWS;
const LIST_PADDING_VERTICAL = MONTH_ROW_HEIGHT * Math.floor(VISIBLE_ROWS / 2);

const FISCAL_START_MONTH_KEY = "fiscalStartMonth";

interface FiscalYearScreenProps {
  next: () => void;
  prev: () => void;
  step: number;
  totalSteps: number;
  fiscalMonth: string;
  setFiscalMonth: (m: string) => void;
}

export default function FiscalYearScreen({
  next,
  prev,
  step,
  totalSteps,
  fiscalMonth,
  setFiscalMonth,
}: FiscalYearScreenProps) {

  const progress = (step / totalSteps) * 100;
  const listRef = useRef<FlatList<string> | null>(null);
  const { get: authGet, put: authPut } = useAuthApi();

  const [loadingFetch, setLoadingFetch] = useState(true);
  const [saving, setSaving] = useState(false);
  const rafRef = useRef<number | null>(null);

  /* ---------------- Persist Helper ---------------- */
  const persistFiscalMonthToStorage = useCallback(async (name: string) => {
    const idx = MONTHS.indexOf(name);
    const monthNumber = idx >= 0 ? idx + 1 : 1;
    await AsyncStorage.setItem(
      FISCAL_START_MONTH_KEY,
      JSON.stringify({ month: monthNumber, name })
    );
  }, []);
  /* ------------------------------------------------ */

  /* ---------------- Scroll Logic ---------------- */
  const handleScroll = useCallback(
    (scrollY: number) => {
      const rawIndex = Math.round(scrollY / MONTH_ROW_HEIGHT);
      const clamped = Math.max(0, Math.min(MONTHS.length - 1, rawIndex));
      const name = MONTHS[clamped];
      if (name !== fiscalMonth) {
        setFiscalMonth(name);
        persistFiscalMonthToStorage(name);
      }
    },
    [fiscalMonth, setFiscalMonth, persistFiscalMonthToStorage]
  );

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const scrollY = e.nativeEvent.contentOffset.y;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => handleScroll(scrollY));
    },
    [handleScroll]
  );

  const handleMonthPress = useCallback(
    (item: string) => {
      const index = MONTHS.indexOf(item);
      if (index >= 0) {
        listRef.current?.scrollToOffset({
          offset: index * MONTH_ROW_HEIGHT,
          animated: true,
        });
        setFiscalMonth(item);
        persistFiscalMonthToStorage(item);
      }
    },
    [setFiscalMonth, persistFiscalMonthToStorage]
  );
  /* ---------------------------------------------- */

  /* ---------------- Load Existing ---------------- */
  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoadingFetch(true);
      try {
        const resp = await authGet<{ data: { fiscal_year_start_month: number } }>(
          "preferences/fiscal-year-start-month"
        );

        const monthNum = resp?.data?.fiscal_year_start_month ?? 1;
        const idx = Math.max(0, Math.min(11, monthNum - 1));
        const monthName = MONTHS[idx];

        setFiscalMonth(monthName);
        await persistFiscalMonthToStorage(monthName);

        setTimeout(() => {
          listRef.current?.scrollToOffset({
            offset: idx * MONTH_ROW_HEIGHT,
            animated: false,
          });
        }, 100);
      } catch {
        setFiscalMonth(MONTHS[0]);
        await persistFiscalMonthToStorage(MONTHS[0]);
      } finally {
        mounted && setLoadingFetch(false);
      }
    })();

    return () => {
      mounted = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);
  /* ---------------------------------------------- */

  /* ---------------- SAVE ON NEXT ---------------- */
  const onNextPress = useCallback(async () => {
    const idx = MONTHS.indexOf(fiscalMonth);
    const monthNumber = idx >= 0 ? idx + 1 : 1;

    setSaving(true);
    try {
      // 🔍 CONSOLE CHECK (requested)
      console.log("Saving Fiscal Year Start Month →", {
        monthNumber,
        fiscalMonth,
      });

      await authPut(
        `preferences/fiscal-year-start-month?month=${monthNumber}`
      );

      await persistFiscalMonthToStorage(fiscalMonth);

      console.log("Fiscal year start month saved ✅");
      next();
    } catch (err) {
      console.error("Failed to save fiscal month ❌", err);
      Alert.alert(
        "Save error",
        "Could not save fiscal year start month. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }, [authPut, fiscalMonth, next, persistFiscalMonthToStorage]);
  /* ---------------------------------------------- */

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
            <Text style={styles.title}>
              When does your fiscal year start?
            </Text>
          </View>

          {loadingFetch ? (
            <View style={[styles.loadingWrap, { height: LIST_HEIGHT }]}>
              <ActivityIndicator size="large" color="#1E4DB3" />
            </View>
          ) : (
            <View style={styles.pickerContainer}>
              <View style={styles.line} />
              <View style={[styles.line, styles.bottomLine]} />

              <FlatList
                ref={listRef}
                data={MONTHS}
                keyExtractor={(m) => m}
                renderItem={({ item }) => {
                  const active = item === fiscalMonth;
                  return (
                    <TouchableOpacity
                      onPress={() => handleMonthPress(item)}
                      style={[styles.monthRow, active && styles.monthRowActive]}
                    >
                      <Text
                        style={[
                          styles.monthText,
                          active ? styles.activeText : styles.inactiveText,
                        ]}
                      >
                        {item}
                      </Text>
                    </TouchableOpacity>
                  );
                }}
                showsVerticalScrollIndicator={false}
                onScroll={onScroll}
                scrollEventThrottle={16}
                snapToInterval={MONTH_ROW_HEIGHT}
                decelerationRate="fast"
                contentContainerStyle={styles.listContent}
              />
            </View>
          )}

          <View style={styles.footer}>
            <TouchableOpacity onPress={prev}>
              <Text style={styles.prevTxt}>← Prev</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.nextBtn}
              onPress={onNextPress}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.nextTxt}>Next →</Text>
              )}
            </TouchableOpacity>
          </View>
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
  progressBackground: { height: 4, backgroundColor: "#e7eefb", borderRadius: 4 },
  progressFill: { height: 4, backgroundColor: "#1E4DB3" },
  header: { flexDirection: "row", alignItems: "center", marginBottom: 40 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: "#1E4DB3", marginRight: 15 },
  title: { fontSize: 28, fontWeight: "800", color: "#0D47A1" },
  pickerContainer: { height: LIST_HEIGHT, justifyContent: "center" },
  line: { position: "absolute", top: LIST_PADDING_VERTICAL, height: 1, backgroundColor: "#E4ECFF", width: "100%" },
  bottomLine: { top: LIST_PADDING_VERTICAL + MONTH_ROW_HEIGHT },
  listContent: { paddingTop: LIST_PADDING_VERTICAL, paddingBottom: LIST_PADDING_VERTICAL },
  monthRow: { height: MONTH_ROW_HEIGHT, justifyContent: "center", alignItems: "center" },
  monthRowActive: { backgroundColor: "#F0F5FF" },
  monthText: { fontSize: 26 },
  activeText: { fontWeight: "800", color: "#0D47A1" },
  inactiveText: { color: "#444" },
  footer: { flexDirection: "row", justifyContent: "space-between", marginTop: "auto" },
  prevTxt: { fontSize: 18, fontWeight: "600" },
  nextBtn: { backgroundColor: "#1E4DB3", padding: 14, borderRadius: 30 },
  nextTxt: { color: "#fff", fontWeight: "700" },
  loadingWrap: { alignItems: "center", justifyContent: "center" },
});
