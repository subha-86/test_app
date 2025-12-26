import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

export default function CallsMadeCard() {
  const router = useRouter();

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.85}
      onPress={() => router.push("./calls")}
    >
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Ionicons name="call-outline" size={22} color="#F59E0B" />
          <Text style={styles.title}>Calls Made</Text>
        </View>
        <Text style={styles.period}>Monthly ›</Text>
      </View>

      <Text style={styles.main}>Attempted</Text>
      <Text style={styles.sub}>96 calls</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#fff",
    borderRadius: 22,
    padding: 18,
    elevation: 3,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  title: {
    fontSize: 18,
    fontWeight: "800",
    color: "#F59E0B",
  },
  period: {
    color: "#9ca3af",
    fontWeight: "600",
  },
  main: {
    marginTop: 14,
    fontSize: 20,
    fontWeight: "900",
    color: "#000",
  },
  sub: {
    marginTop: 4,
    fontSize: 16,
    color: "#6b7280",
  },
});
