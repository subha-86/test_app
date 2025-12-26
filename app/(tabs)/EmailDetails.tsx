// app/components/EmailDetails.tsx
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React from "react";
import {
  ImageBackground,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

const background = require("../../assets/images/background.png");

export default function EmailDetails() {
  const router = useRouter();
  const { to, subject } = useLocalSearchParams();

  return (
    <ImageBackground source={background} style={styles.page} resizeMode="cover">
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.push("./Emails")}>
          <Ionicons name="arrow-back" size={26} color="#1E4DB3" />
        </TouchableOpacity>

        <Text style={styles.headerTitle} numberOfLines={1}>
          {subject}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.section}>To</Text>
        <Text style={styles.text}>{to}</Text>

        <Text style={styles.section}>Snippet</Text>
        <Text style={styles.text}>
          Dear TEST COMPANY Team, Thank you for taking the time to meet with us...
        </Text>

        <Text style={styles.section}>Body</Text>
        <Text style={styles.text}>
          Dear TEST COMPANY Team,
          {"\n\n"}
          Thank you for taking the time to meet with us for our monthly visit...
        </Text>
      </ScrollView>

      {/* ACTION BUTTONS — SINGLE LINE */}
      <View style={styles.actions}>
        <ActionBtn icon="create-outline" label="Edit" />
        <ActionBtn icon="send-outline" label="Send" />
        <ActionBtn icon="trash-outline" label="Delete" />
        <ActionBtn icon="document-outline" label="Draft" />
      </View>
    </ImageBackground>
  );
}

function ActionBtn({ icon, label }: { icon: any; label: string }) {
  return (
    <TouchableOpacity style={styles.actionBtn} activeOpacity={0.85}>
      <Ionicons name={icon} size={18} color="#fff" />
      <Text style={styles.actionText}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    padding: 16,
  },

  /* HEADER */
  header: {
    backgroundColor: "#fff",
    borderRadius: 26,
    padding: 16,
    marginBottom: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  headerTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1E4DB3",
    flex: 1,
  },

  /* CONTENT */
  content: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 16,
    paddingBottom: 60,
  },

  section: {
    color: "#1E4DB3",
    fontWeight: "800",
    marginTop: 14,
  },

  text: {
    fontSize: 15,
    marginTop: 6,
    lineHeight: 22,
    color: "#111",
  },

  /* ACTION BAR */
  actions: {
    position: "relative",
    bottom: 150,
    left: 5,
    right: 16,
    flexDirection: "row",
    justifyContent: "space-between",
  },

  actionBtn: {
    flex: 1,
    backgroundColor: "#1E4DB3",
    marginHorizontal: 3,
    paddingVertical: 10,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },

  actionText: {
    color: "#fff",
    fontWeight: "800",
    marginLeft: 6,
    fontSize: 13,
  },
});
