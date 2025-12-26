// app/components/EmailCard.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

export default function EmailCard() {
  const router = useRouter();

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.9}
      onPress={() => router.push("./components/Emails")}
    >
      <View style={styles.left}>
        <Text style={styles.title}>Emails sent</Text>
        <Text style={styles.sent}>Sent</Text>
        <Text style={styles.count}>96 emails</Text>
      </View>

      <View style={styles.right}>
        <View style={styles.circle}>
          <Text style={styles.circleText}>96</Text>
        </View>
        <View style={styles.drafts}>
          <Text style={styles.draftsText}>Drafts</Text>
          <Ionicons name="chevron-forward" size={16} color="#9ca3af" />
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#fff",
    borderRadius: 22,
    padding: 18,
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
    elevation: 3,
  },
  left: {},
  title: { fontSize: 18, fontWeight: "800", color: "#1E4DB3" },
  sent: { fontSize: 16, fontWeight: "800", marginTop: 8 },
  count: { color: "#9ca3af", marginTop: 4 },

  right: { alignItems: "flex-end" },
  circle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 8,
    borderColor: "#3b82f6",
    alignItems: "center",
    justifyContent: "center",
  },
  circleText: { fontWeight: "900", fontSize: 16 },
  drafts: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
  },
  draftsText: { color: "#9ca3af", fontWeight: "600", marginRight: 2 },
});
