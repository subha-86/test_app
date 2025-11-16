// app/(auth)/(onboard)/Onboard.tsx
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";

import FinalWelcomeScreen from "./FinalWelcomeScreen";
import FiscalYearScreen from "./FiscalYearScreen";
import MonthlyBreakdownScreen from "./MonthlyBreakdownScreen";
import QuarterlyBreakdownScreen from "./QuarterlyBreakdownScreen";
import RevenueGoalScreen from "./RevenueGoalScreen";
import TrackingScreen from "./TrackingScreen";
import VolumeGoalScreen from "./VolumeGoalScreen";
import WelcomeScreen from "./WelcomeScreen";

const SCREENS = [
  FinalWelcomeScreen, // step 0
  WelcomeScreen,      // 1
  FiscalYearScreen,   // 2
  RevenueGoalScreen,  // 3
  VolumeGoalScreen,   // 4
  TrackingScreen,     // 5  <-- branching happens after this
  MonthlyBreakdownScreen, // 6
  QuarterlyBreakdownScreen, // 7
];

export default function Onboard() {
  const router = useRouter();

  const [step, setStep] = useState(0);

  // shared onboarding state
  const [fiscalMonth, setFiscalMonth] = useState<string>("");
  const [revenueTarget, setRevenueTarget] = useState<number>(500000);
  const [volumeTarget, setVolumeTarget] = useState<number>(5000);
  const [trackingFrequency, setTrackingFrequency] = useState<"Monthly" | "Quarterly">("Monthly");

  // breakdowns (initial distribution)
  const monthlyInit = useMemo(() => new Array(12).fill(Math.round(volumeTarget / 12)), [volumeTarget]);
  const quarterlyInit = useMemo(() => new Array(4).fill(Math.round(volumeTarget / 4)), [volumeTarget]);
  const [monthlyBreakdown, setMonthlyBreakdown] = useState<number[]>(monthlyInit);
  const [quarterlyBreakdown, setQuarterlyBreakdown] = useState<number[]>(quarterlyInit);

  // helper indexes
  const trackingIndex = 5;
  const monthlyIndex = 6;
  const quarterlyIndex = 7;
  const lastIndex = SCREENS.length - 1;

  // Path to your app's tabs. Update if your tabs route is different.
  // Common values: "/(tabs)", "/", "/home", "/tabs". Change to match your app routes.
  const TABS_ROUTE = "/(tabs)";

  // next() now branches when leaving the TrackingScreen and finally navigates to tabs
  const next = () => {
    setStep((current) => {
      // If currently at TrackingScreen, branch into the correct breakdown screen
      if (current === trackingIndex) {
        if (trackingFrequency === "Monthly") return Math.min(monthlyIndex, lastIndex);
        return Math.min(quarterlyIndex, lastIndex);
      }

      // If currently on the monthly or quarterly breakdown screen, go to tabs
      if (current === monthlyIndex || current === quarterlyIndex) {
        // navigate to tabs and do not progress further in local onboarding state
        // use replace so onboarding isn't left in the back stack
        try {
          router.replace(TABS_ROUTE);
        } catch (e) {
          // fallback: push to root if replace fails
          try { router.replace("/"); } catch {}
        }
        // return current to avoid changing step in-memory (navigation away happens)
        return current;
      }

      // Normal increment
      return Math.min(current + 1, lastIndex);
    });
  };

  const prev = () => setStep((s) => Math.max(s - 1, 0));
  const Screen = SCREENS[step];

  return (
    <View style={styles.container}>
      <Screen
        // navigation
        next={next}
        prev={prev}
        step={step}
        totalSteps={SCREENS.length}
        // state
        fiscalMonth={fiscalMonth}
        setFiscalMonth={setFiscalMonth}
        revenueTarget={revenueTarget}
        setRevenueTarget={setRevenueTarget}
        volumeTarget={volumeTarget}
        setVolumeTarget={setVolumeTarget}
        trackingFrequency={trackingFrequency}
        setTrackingFrequency={setTrackingFrequency}
        monthlyBreakdown={monthlyBreakdown}
        setMonthlyBreakdown={setMonthlyBreakdown}
        quarterlyBreakdown={quarterlyBreakdown}
        setQuarterlyBreakdown={setQuarterlyBreakdown}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
});
