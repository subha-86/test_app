import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

export default function ActionsCard() {
  const router = useRouter();

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      style={styles.card}
      onPress={() => router.push("./Action")}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Actions</Text>

        <View style={styles.todayWrap}>
          <Text style={styles.today}>Today</Text>
          <Ionicons name="chevron-forward" size={16} color="#9ca3af" />
        </View>
      </View>

      {/* Main text */}
      <Text style={styles.mainText}>
        Stay prepared for your next conversations
      </Text>

      {/* Divider */}
      <View style={styles.divider} />

      {/* Footer */}
      <Text style={styles.subText}>
        Would like AI to generate workflows with it?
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
    color: "#1E4DB3",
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

  divider: {
    height: 1,
    backgroundColor: "#e5e7eb",
    marginVertical: 14,
  },

  subText: {
    fontSize: 14,
    color: "#9ca3af",
  },
});
