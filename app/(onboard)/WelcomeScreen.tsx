import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import {
  ImageBackground,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

interface WelcomeScreenProps {
  next: () => void;
  prev: () => void;
  step: number;
  totalSteps: number;
}

const USER_NAME_STORAGE_KEY = "authUserName";

export default function WelcomeScreen({
  next,
  prev,
  step,
  totalSteps,
}: WelcomeScreenProps) {
  const progress = (step / totalSteps) * 100;

  const [userName, setUserName] = useState<string>("User");
  const [loadingName, setLoadingName] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(USER_NAME_STORAGE_KEY);
        if (!mounted) return;

        if (stored?.trim()) {
          setUserName(stored.charAt(0).toUpperCase() + stored.slice(1));
        }
      } catch (e) {
        console.warn("Username load failed", e);
      } finally {
        mounted && setLoadingName(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const displayName = loadingName ? "…" : userName;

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

          {/* Header */}
          <View style={styles.topRow}>
            <View style={styles.avatar} />

            <View style={styles.textWrap}>
              <Text style={styles.title}>Welcome,</Text>
              <Text style={[styles.title, styles.username]}>
                {displayName}
              </Text>
              <Text style={styles.subtitle}>
                We’re setting up your preferences for a personalized experience.
              </Text>
            </View>
          </View>

          {/* Spacer instead of image */}
          <View style={{ flex: 1 }} />

          {/* Footer */}
          <View style={styles.footer}>
            <TouchableOpacity onPress={prev}>
              <Text style={[styles.prevTxt, step === 1 && { opacity: 0 }]}>
                ← Prev
              </Text>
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
  /* Background */
  bg: {
    flex: 1,
    width: "100%",
    height: "100%",
  },
  safe: {
    flex: 1,
  },

  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingVertical: 40,
  },

  /* Progress bar */
  progressBackground: {
    height: 4,
    width: "100%",
    backgroundColor: "rgba(231,238,251,0.6)",
    borderRadius: 4,
    marginBottom: 40,
  },
  progressFill: {
    height: 4,
    backgroundColor: "#1E4DB3",
    borderRadius: 4,
  },

  /* Header */
  topRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#1E4DB3",
    marginRight: 15,
    marginTop: 4,
  },
  textWrap: {
    flex: 1,
  },

  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#0D47A1",
    lineHeight: 32,
  },
  username: {
    marginTop: 0,
  },
  subtitle: {
    marginTop: 12,
    color: "#1E4DB3",
    fontSize: 16,
  },

  /* Footer */
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 40,
  },
  prevTxt: {
    color: "#333",
    fontSize: 16,
    fontWeight: "600",
  },
  nextBtn: {
    backgroundColor: "#1E4DB3",
    paddingHorizontal: 25,
    paddingVertical: 14,
    borderRadius: 30,
    minWidth: 120,
    alignItems: "center",
  },
  nextTxt: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
  },
});
