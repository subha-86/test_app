// app/(auth)/(onboard)/TrackingScreen.tsx
import React from "react";
import { SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

export default function TrackingScreen({
  next,
  prev,
  trackingFrequency,
  setTrackingFrequency,
  step, // Added for consistency
  totalSteps, // Added for consistency
}: {
  next: () => void;
  prev: () => void;
  trackingFrequency: "Monthly" | "Quarterly";
  setTrackingFrequency: (v: "Monthly" | "Quarterly") => void;
  step: number; // For progress bar
  totalSteps: number; // For progress bar
}) {
  // Calculate progress based on current step index (0-based)
  const progress = ((step) / totalSteps) * 100;

  const isQuarterlyActive = trackingFrequency === "Quarterly";
  const isMonthlyActive = trackingFrequency === "Monthly";

  return (
    <SafeAreaView style={styles.container}>
      {/* Progress Bar (Consistent with FiscalYearScreen) */}
      <View style={styles.progressBackground}>
        <View style={[styles.progressFill, { width: `${progress}%` }]} />
      </View>
      
      <View style={styles.contentArea}>
        {/* Header (Consistent with FiscalYearScreen) */}
        <View style={styles.header}>
          <View style={styles.avatar} />
          <Text style={styles.title}>How do you want to track your targets?</Text>
        </View>

        {/* Toggle Button Wrap */}
        <View style={styles.toggleWrap}>
          {/* Quarterly Button */}
          <TouchableOpacity
            onPress={() => setTrackingFrequency("Quarterly")}
            style={[
              styles.toggleBtn,
              styles.toggleLeft,
              isQuarterlyActive ? styles.toggleActive : styles.toggleInactive,
            ]}
          >
            <Text style={[styles.toggleText, isQuarterlyActive ? styles.tActiveTxt : styles.tInactiveTxt]}>Quarterly</Text>
          </TouchableOpacity>

          {/* Monthly Button */}
          <TouchableOpacity
            onPress={() => setTrackingFrequency("Monthly")}
            style={[
              styles.toggleBtn,
              styles.toggleRight,
              isMonthlyActive ? styles.toggleActive : styles.toggleInactive,
            ]}
          >
            <Text style={[styles.toggleText, isMonthlyActive ? styles.tActiveTxt : styles.tInactiveTxt]}>Monthly</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.hint}>Stay sharp with quick check-ins—boost TEUs & revenue month by month.</Text>
      </View>

      {/* Footer block: Prev/Next buttons */}
      <View style={styles.footer}>
        <TouchableOpacity onPress={prev}><Text style={styles.prevTxt}>← Prev</Text></TouchableOpacity>
        <TouchableOpacity style={styles.nextBtn} onPress={next}><Text style={styles.nextTxt}>Next →</Text></TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    padding: 20, 
    backgroundColor: "#fff",
    justifyContent: 'space-between' ,// Use space-between to push footer to bottom
    paddingVertical: 60,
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
    borderRadius: 4 
},
  contentArea: {
    alignItems: 'center',
    
},
  header: { 
    flexDirection: "row", 
    alignItems: "center", 
    marginBottom: 40,
    width: '100%',
    paddingHorizontal: 10,
},
  avatar: { 
    width: 56, // Increased size for consistency with FiscalYearScreen
    height: 56, 
    borderRadius: 28, 
    backgroundColor: "#1E4DB3", 
    marginRight: 15 
},
  title: { 
    fontFamily: "Urbanist", // Assuming font family
    fontSize: 28, // Increased size for consistency with FiscalYearScreen
    fontWeight: "800", 
    flex: 1, 
    textAlign: "left", 
    color: "#0D47A1" 
},
  // --- Toggle Styles to Match Image ---
  toggleWrap: { 
    flexDirection: "row", 
    alignSelf: "stretch", 
    marginHorizontal: 20,
    borderRadius: 50, // High radius for capsule shape
    borderColor: "#1E4DB3",
    borderWidth: 1,
    overflow: "hidden", 
    backgroundColor: "#fff", // Default background for the wrapper
},
  toggleBtn: { 
    flex: 1, 
    paddingHorizontal: 18, 
    paddingVertical: 14, 
    alignItems: 'center',
    justifyContent: 'center',
    // Removed empty toggleLeft/toggleRight styles as they are redundant
},
  toggleLeft: {
    // Kept for prop application but empty since wrapper handles rounding
},
  toggleRight: {
    // Kept for prop application but empty since wrapper handles rounding
},
  toggleActive: { 
    backgroundColor: "#1E4DB3", 
  },
  toggleInactive: { 
    backgroundColor: "#fff",
  },
  toggleText: { 
    fontFamily: "Urbanist",
    fontSize: 18, 
    fontWeight: "600",
  },
  tActiveTxt: { 
    color: "#fff" 
  },
  tInactiveTxt: { 
    color: "#000" 
  },
  // ------------------------------------
  hint: { 
    fontFamily: "Urbanist",
    textAlign: "center", 
    color: "#8b94a2", 
    marginTop: 25,
    paddingHorizontal: 30, // Added padding to constrain text
    fontSize: 16,
  },
  footer: { 
    flexDirection: "row", 
    justifyContent: "space-between", 
    alignItems: "center", 
    paddingVertical: 18, 
    paddingHorizontal: 10,
    width: '100%',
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
    justifyContent: "center", 
    alignItems: "center" 
  },
  nextTxt: { 
    fontFamily: "Urbanist", 
    color: "#fff", 
    fontWeight: "700", 
    fontSize: 16 
  },
});