// app/components/Emails.tsx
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

const background = require("../../assets/images/background.png");

const MOCK_EMAILS = Array.from({ length: 6 }).map((_, i) => ({
  id: String(i),
  to: "sailwithcrm@gmail.com",
  subject: "Follow-up: Follow-up with TEST COMPANY",
}));

export default function Emails() {
  const router = useRouter();

  return (
    <ImageBackground source={background} style={styles.page} resizeMode="cover">
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.push("/(tabs)")
}>
          <Ionicons name="arrow-back" size={26} />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Drafts</Text>

        <View style={styles.headerIcons}>
          <Ionicons name="add-circle-outline" size={26} />
          <Ionicons
            name="mail-outline"
            size={26}
            style={{ marginLeft: 12 }}
          />
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        {MOCK_EMAILS.map((mail) => (
          <TouchableOpacity
            key={mail.id}
            style={styles.card}
            activeOpacity={0.9}
            onPress={() =>
              router.push({
                pathname: "./EmailDetails",
                params: mail,
              })
            }
          >
            <Text style={styles.label}>
              To: <Text style={styles.value}>{mail.to}</Text>
            </Text>

            <Text style={styles.subject}>
              Subject: {mail.subject}
            </Text>

            <Text style={styles.more}>Know More</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    padding: 16,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#fff",
    borderRadius: 26,
    padding: 16,
    marginBottom: 16,
  },

  headerTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#1E4DB3",
  },

  headerIcons: {
    flexDirection: "row",
  },

  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    elevation: 2,
  },

  label: {
    fontWeight: "700",
  },

  value: {
    fontWeight: "500",
  },

  subject: {
    marginTop: 8,
    fontWeight: "200",
  },

  more: {
    marginTop: 10,
    color: "#1E4DB3",
    fontWeight: "700",
    alignSelf: "flex-end",
  },
});
