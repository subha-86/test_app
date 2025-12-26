import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

export default function ActionsCard() {
  const router = useRouter();

  return (
    <TouchableOpacity
      activeOpacity={0.92}
      style={styles.card}
       onPress={() => router.push("./Action")}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Actions</Text>

        <View style={styles.todayWrap}>
          <Text style={styles.today}>Today</Text>
          <Ionicons name="chevron-forward" size={18} color="#9ca3af" />
        </View>
      </View>

      {/* Main text */}
      <Text style={styles.mainText}>
        Stay prepared for your next{"\n"}conversations
      </Text>

      {/* Divider */}
      <View style={styles.divider} />

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={styles.subText}>
          Would like AI to generate workflows{"\n"}with it?
        </Text>

        <View style={styles.buttonRow}>
          <TouchableOpacity style={styles.yesBtn}>
            <Text style={styles.yesText}>Yes</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.noBtn}>
            <Text style={styles.noText}>No</Text>
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#fff",
    borderRadius: 26,
    padding: 20,
    marginBottom: 18,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },

  /* Header */
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  title: {
    fontSize: 20,
    fontWeight: "800",
    color: "#1E4DB3",
  },

  todayWrap: {
    flexDirection: "row",
    alignItems: "center",
  },

  today: {
    fontSize: 14,
    fontWeight: "600",
    color: "#9ca3af",
    marginRight: 2,
  },

  /* Body */
  mainText: {
    fontSize: 22,
    fontWeight: "900",
    color: "#000",
    marginTop: 18,
    lineHeight: 30,
  },

  divider: {
    height: 1,
    backgroundColor: "#e5e7eb",
    marginVertical: 18,
  },

  /* Footer */
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },

  subText: {
    fontSize: 14,
    color: "#9ca3af",
    lineHeight: 20,
    flex: 1,
    marginRight: 12,
  },

  buttonRow: {
    flexDirection: "row",
    gap: 10,
  },

  yesBtn: {
    backgroundColor: "#fff",
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: "#dbeafe",
  },

  yesText: {
    color: "#1E4DB3",
    fontWeight: "800",
    fontSize: 14,
  },

  noBtn: {
    backgroundColor: "#fff",
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },

  noText: {
    color: "#6b7280",
    fontWeight: "700",
    fontSize: 14,
  },
});
