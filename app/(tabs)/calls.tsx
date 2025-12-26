import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import {
  ImageBackground,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

const background = require("../../assets/images/background.png");

export default function ActivityScreen() {
  const router = useRouter();

  return (
    <ImageBackground
      source={background}
      style={styles.container}
      resizeMode="cover"
    >
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.push("/(tabs)")
}>
          <Ionicons name="arrow-back" size={26} color="#000" />
        </TouchableOpacity>

        <View style={styles.titleWrap}>
          <Ionicons name="flame-outline" size={22} color="#6318ccff" />
          <Text style={styles.title}>calls</Text>
        </View>
      </View>

      {/* Graph Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>month vs calls Graph</Text>
          <Text style={styles.period}>Quarterly</Text>
        </View>

        <View style={styles.graphPlaceholder}>
          <Text style={styles.graphText}>📊 Graph Area</Text>
        </View>

        <View style={styles.legend}>
          <Text style={styles.legendItem}>● calls</Text>
          <Text style={styles.legendItem}>● month</Text>
        </View>
      </View>

      {/* Actions Section */}
      <View style={styles.actions}>
        <View style={styles.actionsHeader}>
          <Ionicons name="anchor-outline" size={22} color="#1E4DB3" />
          <Text style={styles.actionsTitle}>Actions</Text>
        </View>

        <Text style={styles.actionsSub}>
          Below are the suggested actions to reach your goal
        </Text>
      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 18,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
  },

  titleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#4f1cbcff",
  },

  card: {
    backgroundColor: "#fff",
    borderRadius: 22,
    padding: 16,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },

  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },

  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
  },

  period: {
    fontSize: 10,
    color: "#6b7280",
  },

  graphPlaceholder: {
    height: 180,
    borderRadius: 12,
    backgroundColor: "#f1f5f9",
    alignItems: "center",
    justifyContent: "center",
  },

  graphText: {
    color: "#9ca3af",
    fontSize: 16,
  },

  legend: {
    flexDirection: "row",
    gap: 20,
    marginTop: 12,
  },

  legendItem: {
    color: "#6b7280",
    fontWeight: "600",
  },

  actions: {
    marginTop: 24,
  },

  actionsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  actionsTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#1E4DB3",
  },

  actionsSub: {
    marginTop: 8,
    fontSize: 14,
    color: "#1e50a8ff",
  },
});
