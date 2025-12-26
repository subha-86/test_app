import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

export default function UpcomingMeetingsCard() {
  const router = useRouter();

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      style={styles.card}
      onPress={() => router.push("./upcoming-meetings")}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Upcoming Meetings</Text>

        <View style={styles.todayWrap}>
          <Text style={styles.today}>Today</Text>
          <Ionicons name="chevron-forward" size={16} color="#9ca3af" />
        </View>
      </View>

      {/* Main text */}
      <Text style={styles.mainText}>
        Stay prepared for your next conversations
      </Text>

      {/* Sub text */}
      <Text style={styles.subText}>
        Review your day at a glance
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 22,
    padding: 18,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  title: {
    fontSize: 18,
    fontWeight: "800",
    color: "#2563EB", // blue like screenshot
  },

  todayWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },

  today: {
    fontSize: 14,
    fontWeight: "600",
    color: "#9ca3af",
  },

  mainText: {
    fontSize: 20,
    fontWeight: "900",
    color: "#000",
    marginTop: 16,
    lineHeight: 26,
  },

  subText: {
    fontSize: 16,
    color: "#9ca3af",
    marginTop: 10,
  },
});
