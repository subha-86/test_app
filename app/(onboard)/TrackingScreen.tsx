// app/(auth)/(onboard)/TrackingScreen.tsx
import {
  ImageBackground,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export default function TrackingScreen({
  next,
  prev,
  trackingFrequency,
  setTrackingFrequency,
  step,
  totalSteps,
}: {
  next: () => void;
  prev: () => void;
  trackingFrequency: "Monthly" | "Quarterly";
  setTrackingFrequency: (v: "Monthly" | "Quarterly") => void;
  step: number;
  totalSteps: number;
}) {
  const progress = (step / totalSteps) * 100;

  const isQuarterlyActive = trackingFrequency === "Quarterly";
  const isMonthlyActive = trackingFrequency === "Monthly";

  return (
    <ImageBackground
      source={require("../../assets/images/background.png")}
      style={styles.bg}
      resizeMode="cover"
    >
      <SafeAreaView style={styles.safe}>
        <View style={styles.container}>
          {/* Progress Bar */}
          <View style={styles.progressBackground}>
            <View style={[styles.progressFill, { width: `${progress}%` }]} />
          </View>

          <View style={styles.contentArea}>
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.avatar} />
              <Text style={styles.title}>
                How do you want to track your targets?
              </Text>
            </View>

            {/* Toggle Buttons */}
            <View style={styles.toggleWrap}>
              <TouchableOpacity
                onPress={() => setTrackingFrequency("Quarterly")}
                style={[
                  styles.toggleBtn,
                  isQuarterlyActive ? styles.toggleActive : styles.toggleInactive,
                ]}
              >
                <Text
                  style={[
                    styles.toggleText,
                    isQuarterlyActive ? styles.tActiveTxt : styles.tInactiveTxt,
                  ]}
                >
                  Quarterly
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setTrackingFrequency("Monthly")}
                style={[
                  styles.toggleBtn,
                  isMonthlyActive ? styles.toggleActive : styles.toggleInactive,
                ]}
              >
                <Text
                  style={[
                    styles.toggleText,
                    isMonthlyActive ? styles.tActiveTxt : styles.tInactiveTxt,
                  ]}
                >
                  Monthly
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.hint}>
              Stay sharp with quick check-ins—boost TEUs & revenue month by month.
            </Text>
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <TouchableOpacity onPress={prev}>
              <Text style={styles.prevTxt}>← Prev</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.nextBtn} onPress={next}>
              <Text style={styles.nextTxt}>Next →</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1 },
  safe: { flex: 1 },

  container: {
    flex: 1,
    padding: 20,
    justifyContent: "space-between",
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
    borderRadius: 4,
  },

  contentArea: {
    alignItems: "center",
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 40,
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
    fontSize: 28,
    fontWeight: "800",
    flex: 1,
    textAlign: "left",
    color: "#0D47A1",
  },

  toggleWrap: {
    flexDirection: "row",
    alignSelf: "stretch",
    marginHorizontal: 20,
    borderRadius: 50,
    borderColor: "#1E4DB3",
    borderWidth: 1,
    overflow: "hidden",
    backgroundColor: "#fff",
  },
  toggleBtn: {
    flex: 1,
    paddingHorizontal: 18,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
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
  tActiveTxt: { color: "#fff" },
  tInactiveTxt: { color: "#000" },

  hint: {
    fontFamily: "Urbanist",
    textAlign: "center",
    color: "#1E4DB3",
    marginTop: 25,
    paddingHorizontal: 30,
    fontSize: 16,
  },

  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 18,
    paddingHorizontal: 10,
    width: "100%",
  },
  prevTxt: {
    fontFamily: "Urbanist",
    color: "#000000ff",
    fontSize: 18,
    fontWeight: "600",
  },
  nextBtn: {
    backgroundColor: "#1E4DB3",
    paddingHorizontal: 25,
    paddingVertical: 14,
    borderRadius: 30,
    minWidth: 120,
    justifyContent: "center",
    alignItems: "center",
  },
  nextTxt: {
    fontFamily: "Urbanist",
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
  },
});
