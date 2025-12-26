import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import {
  ImageBackground,
  SafeAreaView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";

export default function UpcomingMeetingsScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.page}>
      {/* Background image */}
      <ImageBackground
        source={require("../../assets/images/background.png")}
        style={styles.bg}
        resizeMode="cover"
      >
        {/* White card */}
        <View style={styles.card}>
          {/* Back button */}
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => router.replace("/(tabs)")}
          >
            <Ionicons name="arrow-back" size={26} color="#000" />
          </TouchableOpacity>

          {/* Empty content for now (calendar goes here) */}
          <View style={styles.content} />
        </View>
      </ImageBackground>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
  },

  bg: {
    flex: 1,
  },

  card: {
    flex: 1,
    margin: 16,
    backgroundColor: "#ffffff",
    borderRadius: 28,
    paddingTop: 16,
    paddingHorizontal: 16,
  },

  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },

  content: {
    flex: 1,
  },
});
