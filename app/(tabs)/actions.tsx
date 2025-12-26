// app/components/EmailsAnalytics.tsx
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import {
    ImageBackground,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

export default function EmailsAnalytics() {
  const router = useRouter();

  return (
    <ImageBackground
      source={require("../../assets/images/background.png")}
      style={styles.page}
      resizeMode="cover"
    >
      {/* White container */}
      <View style={styles.container}>
        {/* HEADER */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.replace("/(tabs)")}>
            <Ionicons name="arrow-back" size={26} color="#000" />
          </TouchableOpacity>

          <View style={styles.headerTitleWrap}>
            <Ionicons name="mail-outline" size={22} color="#1E4DB3" />
            <Text style={styles.headerTitle}>Emails sent</Text>
          </View>
        </View>

        <ScrollView showsVerticalScrollIndicator={false}>
          {/* GRAPH CARD */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>Emails sent Graph</Text>

              <View style={styles.dropdown}>
                <Text style={styles.dropdownText}>Quarterly</Text>
                <Ionicons name="chevron-down" size={16} color="#555" />
              </View>
            </View>

            {/* Graph */}
            <View style={styles.graph}>
              <View style={styles.yAxis}>
                <Text style={styles.axisText}>600</Text>
                <Text style={styles.axisText}>200</Text>
                <Text style={styles.axisText}>0</Text>
              </View>

              <View style={styles.bars}>
                {["q1", "q2", "q3", "q4"].map((q) => (
                  <View key={q} style={styles.barWrap}>
                    <View style={styles.bar} />
                    <Text style={styles.barLabel}>{q}</Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Legend */}
            <View style={styles.legend}>
              <View style={styles.dot} />
              <Text style={styles.legendText}>Emails</Text>
            </View>
          </View>

          {/* ACTIONS */}
          <View style={styles.actions}>
            <View style={styles.actionsHeader}>
              <Ionicons name="anchor-outline" size={22} color="#1E4DB3" />
              <Text style={styles.actionsTitle}>Actions</Text>
            </View>

            <Text style={styles.actionsSub}>
              Below are the suggested actions to reach your goal
            </Text>
          </View>

          <View style={{ height: 40 }} />
        </ScrollView>
      </View>
    </ImageBackground>
  );
}

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  page: {
    flex: 1,
    padding: 14,
  },

  container: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 30,
    padding: 16,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
  },

  headerTitleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  headerTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#1E4DB3",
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

  dropdown: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },

  dropdownText: {
    fontSize: 14,
    color: "#555",
  },

  graph: {
    flexDirection: "row",
    marginTop: 10,
  },

  yAxis: {
    justifyContent: "space-between",
    paddingRight: 8,
  },

  axisText: {
    fontSize: 12,
    color: "#888",
  },

  bars: {
    flexDirection: "row",
    justifyContent: "space-between",
    flex: 1,
    alignItems: "flex-end",
  },

  barWrap: {
    alignItems: "center",
    gap: 6,
  },

  bar: {
    width: 18,
    height: 90,
    backgroundColor: "#7C83FD",
    borderRadius: 6,
  },

  barLabel: {
    fontSize: 12,
    color: "#444",
  },

  legend: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 12,
  },

  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#7C83FD",
  },

  legendText: {
    fontSize: 14,
  },

  actions: {
    marginTop: 26,
  },

  actionsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  actionsTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#1E4DB3",
  },

  actionsSub: {
    marginTop: 8,
    fontSize: 14,
    color: "#9ca3af",
  },
});
