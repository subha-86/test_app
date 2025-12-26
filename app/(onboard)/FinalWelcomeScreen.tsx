// app/(auth)/(onboard)/FinalWelcomeScreen.tsx
import {
  ImageBackground,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

interface FinalWelcomeScreenProps {
  next: () => void;
}

export default function FinalWelcomeScreen({ next }: FinalWelcomeScreenProps) {
  return (
    <ImageBackground
      source={require("../../assets/images/background.png")}
      style={styles.bg}
      resizeMode="cover"
    >
      <SafeAreaView style={styles.safe}>
        {/* Content Wrapper */}
        <View style={styles.content}>
          {/* Center Text */}
          <View style={styles.center}>
            <Text style={styles.title}>
              Welcome To{"\n"}Sail With AI !
            </Text>
            <Text style={styles.subtitle}>Let’s setup your game plan</Text>
          </View>

          {/* CTA Button */}
          <View style={styles.footer}>
            <TouchableOpacity style={styles.cta} onPress={next}>
              <Text style={styles.ctaTxt}>Get Started →</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  /* 🔹 Full screen background */
  bg: {
    flex: 1,
    width: "100%",
    height: "100%",
  },

  safe: {
    flex: 1,
  },

  content: {
    flex: 1,
    justifyContent: "space-between",
    paddingHorizontal: 30,
    paddingBottom: 80,
  },

  center: {
    marginTop: 120,
    alignItems: "center",
  },

  title: {
    fontSize: 32,
    fontWeight: "800",
    color: "#000000",
    textAlign: "center",
    lineHeight: 40,
    marginBottom: 8,
  },

  subtitle: {
    fontSize: 18,
    color: "#11294cff",
    textAlign: "center",
  },

  footer: {
    alignItems: "center",
  },

  cta: {
    backgroundColor: "#1E4DB3",
    paddingVertical: 14,
    borderRadius: 30,
    width: "60%",
    maxWidth: 350,
    alignItems: "center",
    shadowColor: "#1E4DB3",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 6,
  },

  ctaTxt: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 18,
  },
});
