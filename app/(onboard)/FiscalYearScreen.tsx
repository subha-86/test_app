// app/(auth)/(onboard)/FiscalYearScreen.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuthApi } from "../hooks/authApi"; // adjust path if needed

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December"
];

const MONTH_ROW_HEIGHT = 68;
const VISIBLE_ROWS = 5;
// Total height of the visible scrolling area
const LIST_HEIGHT = MONTH_ROW_HEIGHT * VISIBLE_ROWS; 
// Vertical padding to center the active item (should be (VISIBLE_ROWS / 2) - 0.5 * row_height)
const LIST_PADDING_VERTICAL = MONTH_ROW_HEIGHT * Math.floor(VISIBLE_ROWS / 2);

const FISCAL_START_MONTH_KEY = "fiscalStartMonth"; // storage key used across the app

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
  // Progress bar calculation based on current step index (0-based)
  const progress = ((step) / totalSteps) * 100;
  const listRef = useRef<FlatList<string> | null>(null);
  const { get: authGet, put: authPut } = useAuthApi();

  const [loadingFetch, setLoadingFetch] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);

  // Used to debounce scroll updates
  const rafRef = useRef<number | null>(null);

  // ---- Save selection to AsyncStorage helper ----
  const persistFiscalMonthToStorage = useCallback(async (name: string) => {
    try {
      const idx = MONTHS.findIndex((m) => m.toLowerCase() === name.toLowerCase());
      const monthNumber = idx >= 0 ? idx + 1 : 1;
      const payload = { month: monthNumber, name };
      // Store the structured data or just the name, storing the month number is helpful
      await AsyncStorage.setItem(FISCAL_START_MONTH_KEY, JSON.stringify(payload));
    } catch (err) {
      console.warn("Failed to persist fiscal start month:", err);
    }
  }, []);
  // ------------------------------------------------

  // ---- Scroll handler: compute centered index from scrollY ----
  const handleScroll = useCallback((scrollY: number) => {
    // Calculate the index that is currently visually centered
    const rawIndex = Math.round(scrollY / MONTH_ROW_HEIGHT);
    const clamped = Math.max(0, Math.min(MONTHS.length - 1, rawIndex));
    const name = MONTHS[clamped];
    if (name !== fiscalMonth) {
      setFiscalMonth(name);
      // Persist selection immediately
      persistFiscalMonthToStorage(name);
    }
  }, [fiscalMonth, setFiscalMonth, persistFiscalMonthToStorage]);
  // ---------------------------------------------------------------

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const scrollY = e.nativeEvent.contentOffset.y;
    // Debounce scroll updates using requestAnimationFrame
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = requestAnimationFrame(() => {
      handleScroll(scrollY);
    });
  }, [handleScroll]);

  const handleMonthPress = useCallback((item: string) => {
    const index = MONTHS.indexOf(item);
    if (index >= 0) {
      const offset = index * MONTH_ROW_HEIGHT;
      // Scroll to the selected month
      listRef.current?.scrollToOffset({ offset, animated: true });
      // Update state and persist immediately
      setFiscalMonth(item);
      persistFiscalMonthToStorage(item);
    }
  }, [setFiscalMonth, persistFiscalMonthToStorage]);

  // Load existing fiscal month from API on mount
  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoadingFetch(true);
      try {
        const resp = await authGet<{ data: { fiscal_year_start_month: number } }>(
          "preferences/fiscal-year-start-month"
        );
        if (!mounted) return;

        const monthNum = resp?.data?.fiscal_year_start_month;
        let initialMonth = MONTHS[0];
        let initialIdx = 0;

        if (typeof monthNum === "number" && monthNum >= 1 && monthNum <= 12) {
          initialIdx = monthNum - 1;
          initialMonth = MONTHS[initialIdx];
        }
        
        setFiscalMonth(initialMonth);
        await persistFiscalMonthToStorage(initialMonth);

        // Center the list after state update
        setTimeout(() => {
          const offset = initialIdx * MONTH_ROW_HEIGHT;
          listRef.current?.scrollToOffset({ offset, animated: false });
        }, 100); // Increased timeout slightly for better reliability

      } catch (err) {
        console.error("Failed to load fiscal month:", err);
        if (mounted) {
          // Fallback to January
          Alert.alert("Load error", "Could not load fiscal year start month. Using default (January).");
          setFiscalMonth(MONTHS[0]);
          await persistFiscalMonthToStorage(MONTHS[0]);
          setTimeout(() => {
            listRef.current?.scrollToOffset({ offset: 0, animated: false });
          }, 100);
        }
      } finally {
        if (mounted) setLoadingFetch(false);
      }
    })();

    return () => {
      mounted = false;
      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const render = useCallback(({ item }: { item: string }) => {
    const active = item === fiscalMonth;
    const activeIndex = MONTHS.indexOf(fiscalMonth);
    const currentIndex = MONTHS.indexOf(item);
    const distance = Math.abs(activeIndex - currentIndex);
    // Logic for fading inactive rows based on distance from the center
    let opacity = 1;
    if (distance === 1) opacity = 0.6;
    else if (distance >= 2) opacity = 0.3;

    return (
      <TouchableOpacity
        onPress={() => handleMonthPress(item)}
        activeOpacity={0.8}
        style={[styles.monthRow, active && styles.monthRowActive]}
      >
        <Text
          style={[
            styles.monthText,
            active ? styles.activeText : styles.inactiveText,
            { opacity: active ? 1 : opacity },
          ]}
        >
          {item}
        </Text>
      </TouchableOpacity>
    );
  }, [fiscalMonth, handleMonthPress]);

  const onNextPress = useCallback(async () => {
    const idx = MONTHS.indexOf(fiscalMonth);
    const monthNumber = idx >= 0 ? idx + 1 : 1;

    setSaving(true);
    try {
      // API PUT endpoint uses query param for the month number (1-12)
      const path = `preferences/fiscal-year-start-month?month=${monthNumber}`;
      await authPut(path);

      await persistFiscalMonthToStorage(fiscalMonth);

      next();
    } catch (err) {
      console.error("Failed to save fiscal month:", err);
      Alert.alert("Save error", "Could not save fiscal year start month. Please try again.");
    } finally {
      setSaving(false);
    }
  }, [authPut, fiscalMonth, next, persistFiscalMonthToStorage]);

  if (loadingFetch) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.progressBackground}>
          <View style={[styles.progressFill, { width: `${progress}%` }]} />
        </View>

        <View style={styles.header}>
          <View style={styles.avatar} />
          <Text style={styles.title}>When does your fiscal year start?</Text>
        </View>

        <View style={[styles.loadingWrap, { height: LIST_HEIGHT }]}>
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
      <View style={styles.progressBackground}>
        <View style={[styles.progressFill, { width: `${progress}%` }]} />
      </View>

      <View style={styles.header}>
        <View style={styles.avatar} />
        <Text style={styles.title}>When does your fiscal year start?</Text>
      </View>

      {/* Picker Area */}
      <View style={styles.pickerContainer}>
        {/* Active month indicator lines */}
        <View style={styles.line} />
        <View style={[styles.line, styles.bottomLine]} />

        <FlatList
          ref={listRef}
          data={MONTHS}
          keyExtractor={(m) => m}
          renderItem={render}
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          snapToInterval={MONTH_ROW_HEIGHT}
          decelerationRate="fast"
          contentContainerStyle={styles.listContent}
          getItemLayout={(_, index) => ({
            length: MONTH_ROW_HEIGHT,
            offset: MONTH_ROW_HEIGHT * index,
            index,
          })}
        />
      </View>

      <View style={styles.footer}>
        <TouchableOpacity onPress={prev}>
          <Text style={styles.prevTxt}>← Prev</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.nextBtn} onPress={onNextPress} disabled={saving}>
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.nextTxt}>Next →</Text>}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 20, backgroundColor: "#fff" ,  
      paddingVertical: 40,
}, // Use paddingHorizontal
  // --- Progress Bar Styles ---
  progressBackground: { 
    height: 4, 
    width: "100%", 
    backgroundColor: "#e7eefb", 
    borderRadius: 4, 
    marginBottom: 20, 
    marginTop: 20 // Adjusted marginTop to be consistent with other screens
  },
  progressFill: { height: 4, backgroundColor: "#1E4DB3", borderRadius: 4 },
  // --- Header Styles ---
  header: { 
    flexDirection: "row", 
    alignItems: "center", 
    marginBottom: 40, 
    paddingHorizontal: 10,
    marginTop: 20 // Adjusted marginTop for tighter spacing with progress bar
  },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: "#1E4DB3", marginRight: 15 },
  title: { fontFamily: "Urbanist", fontSize: 28, fontWeight: "800", flex: 1, textAlign: "left", color: "#0D47A1" },
  
  // --- Picker/List Styles ---
  pickerContainer: { 
    height: LIST_HEIGHT, 
    alignSelf: "stretch",
    position: 'relative', // Needed for absolute line positioning
    justifyContent: 'center',
  },
  line: {
    position: 'absolute',
    top: LIST_PADDING_VERTICAL, // Start of the active row
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#E4ECFF', // Light blue divider color
    zIndex: 1,
  },
  bottomLine: {
    top: LIST_PADDING_VERTICAL + MONTH_ROW_HEIGHT, // End of the active row
  },
  listContent: { 
    paddingTop: LIST_PADDING_VERTICAL, 
    paddingBottom: LIST_PADDING_VERTICAL,
    paddingHorizontal: 10, // Added padding to align text with header
  },
  monthRow: { 
    height: MONTH_ROW_HEIGHT, 
    width: "100%", 
    justifyContent: "center", 
    alignItems: "center",
    borderRadius: 8,
  },
  monthRowActive: { 
    backgroundColor: "#F0F5FF", // Lighter background for the active row
  },
  monthText: { fontFamily: "Urbanist", fontSize: 26 },
  activeText: { fontWeight: "800", color: "#0D47A1" }, // Blue active text
  inactiveText: { color: "#444" },
  
  // --- Footer Styles ---
  footer: { 
    flexDirection: "row", 
    justifyContent: "space-between", 
    alignItems: "center", 
    paddingVertical: 18, 
    paddingHorizontal: 10, 
    marginTop: 'auto', // Push to bottom (use 'auto' with flex: 1 container)
    marginBottom: 20,
  },
  prevTxt: { fontFamily: "Urbanist", color: "#333", fontSize: 18, fontWeight: "600" },
  nextBtn: { backgroundColor: "#1E4DB3", paddingHorizontal: 25, paddingVertical: 14, borderRadius: 30, minWidth: 120, justifyContent: "center", alignItems: "center" },
  nextTxt: { fontFamily: "Urbanist", color: "#fff", fontWeight: "700", fontSize: 16 },
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center" }, // Added flex: 1 to loading wrap
});