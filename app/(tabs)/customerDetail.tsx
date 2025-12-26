import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSearchParams } from "expo-router/build/hooks";
import React from "react";
import {
  ImageBackground,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

const BG = require("../../assets/images/background.png");

/* Mock data */
const CUSTOMERS = [
  {
    id: "1",
    company: "XYZ NAME",
    contact: "Andrew G",
    phone: "+91 899898989",
    email: "andrewg@gmail.com",
    designation: "Senior sales executive",
    contractValue: "$ 168,000",
    expectedClose: "30/10/2023",
    expectedProfit: "$ 34,000",
    confidence: "65%",
  },
];

export default function CustomerDetail() {
  const params = useSearchParams();
  const router = useRouter();
  const id = (params?.get("id") as string) || "1";
  const data = CUSTOMERS.find((c) => c.id === id);

  if (!data) return null;

  return (
    <ImageBackground source={BG} style={{ flex: 1 }}>
      <SafeAreaView style={styles.safe}>
        {/* Gradient header */}
        {/* <LinearGradient
          colors={["#0B3B7A", "#103E7E"]}
          style={styles.headerBackground}
        /> */}

        {/* <View style={styles.headerBar}>
          <Text style={styles.headerTitle}>Customer Details</Text>
        </View> */}

        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.floatingTopCard}>
            {/* Title Row */}
            <View style={styles.titleRow}>
              <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                <MaterialIcons name="arrow-back" size={22} color="#0B3B7A" />
              </TouchableOpacity>

              <View style={styles.customerTitleWrap}>
                <Text style={styles.crown}>👑</Text>
                <Text style={styles.customerTitle}>{data.company}</Text>
                <Text style={styles.crown}>👑</Text>
              </View>

              <View style={{ width: 36 }} />
            </View>

            {/* Info */}
            <View style={styles.infoRow}>
              <View style={styles.col}>
                <Text style={styles.infoLabel}>Contact Person</Text>
                <Text style={styles.infoValue}>{data.contact}</Text>

                <Text style={[styles.infoLabel, { marginTop: 12 }]}>Email</Text>
                <Text style={styles.link}>{data.email}</Text>
              </View>

              <View style={styles.col}>
                <Text style={styles.infoLabel}>Phone</Text>
                <Text style={styles.infoValue}>{data.phone}</Text>

                <Text style={[styles.infoLabel, { marginTop: 12 }]}>Designation</Text>
                <Text style={styles.link}>{data.designation}</Text>
              </View>
            </View>

            <View style={styles.divider} />

            {/* Stats */}
            <Stat icon="business-center" label="TOTAL CONTRACT VALUE" value={data.contractValue} />
            <Stat icon="event" label="EXPECTED CLOSE DATE" value={data.expectedClose} />
            <Stat icon="trending-up" label="EXPECTED PROFIT" value={data.expectedProfit} />

            <View style={styles.confidenceRow}>
              <StatSmall icon="verified" label="CONFIDENCE" value={data.confidence} />
              <StatSmall icon="emoji-events" label="RATING" value={data.confidence} />
            </View>

            {/* Action */}
            <TouchableOpacity style={styles.scheduleBtn}>
              <MaterialIcons name="event-available" size={20} color="#fff" />
              <Text style={styles.scheduleBtnText}>Schedule a meeting</Text>
            </TouchableOpacity>
          </View>

          <View style={{ height: 80 }} />
        </ScrollView>
      </SafeAreaView>
    </ImageBackground>
  );
}

/* ---------- Small components ---------- */

function Stat({ icon, label, value }: any) {
  return (
    <View style={styles.statRow}>
      <MaterialIcons name={icon} size={26} color="#0B3B7A" />
      <View style={{ marginLeft: 12 }}>
        <Text style={styles.statLabel}>{label}</Text>
        <Text style={styles.statValue}>{value}</Text>
      </View>
    </View>
  );
}

function StatSmall({ icon, label, value }: any) {
  return (
    <View style={styles.confidenceItem}>
      <MaterialIcons name={icon} size={22} color="#0B3B7A" />
      <View style={{ marginLeft: 8 }}>
        <Text style={styles.statLabel}>{label}</Text>
        <Text style={styles.statValue}>{value}</Text>
      </View>
    </View>
  );
}

/* ---------- Styles ---------- */

const styles = StyleSheet.create({
  safe: { flex: 1 },
  headerBackground: { position: "absolute", top: 0, left: 0, right: 0, height: 140 },
  headerBar: { paddingVertical: 14, alignItems: "center" },
  headerTitle: { color: "#fff", fontSize: 18, fontWeight: "800" },

  container: { paddingTop: 50 },
  floatingTopCard: {
    backgroundColor: "#fff",
    borderRadius: 18,
    marginHorizontal: 16,
    padding: 18,
    elevation: 8,
  },

  titleRow: { flexDirection: "row", alignItems: "center" },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#eef3f8",
    alignItems: "center",
    justifyContent: "center",
  },

  customerTitleWrap: { flex: 1, flexDirection: "row", justifyContent: "center" },
  crown: { fontSize: 16, marginHorizontal: 6 },
  customerTitle: { fontWeight: "800", fontSize: 16, color: "#0B3B7A" },

  infoRow: { flexDirection: "row", marginTop: 16 },
  col: { width: "48%" },
  infoLabel: { fontSize: 12, color: "#7b8b97", fontWeight: "700" },
  infoValue: { fontSize: 14, fontWeight: "700", marginTop: 6 },
  link: { color: "#0B3B7A", fontWeight: "700", marginTop: 6 },

  divider: { height: 1, backgroundColor: "#eef3f8", marginVertical: 16 },

  statRow: { flexDirection: "row", alignItems: "center", marginBottom: 14 },
  statLabel: { fontSize: 12, fontWeight: "800", color: "#0B3B7A" },
  statValue: { fontSize: 16, fontWeight: "700", marginTop: 4 },

  confidenceRow: { flexDirection: "row", justifyContent: "space-between" },
  confidenceItem: { flexDirection: "row", alignItems: "center", width: "48%" },

  scheduleBtn: {
    marginTop: 18,
    backgroundColor: "#0D47A1",
    paddingVertical: 14,
    borderRadius: 14,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  scheduleBtnText: { color: "#fff", fontWeight: "800", marginLeft: 10 },
});
