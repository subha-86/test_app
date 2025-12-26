import { useAuth } from "@clerk/clerk-expo";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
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

import SuggestionsCard from "../component/SuggestionsCard";
import UpcomingEvents from "../component/UpcomingEvents"; // ✅ ADDED

const background = require("../../assets/images/background.png");

export default function Home() {
  const router = useRouter();
  const { signOut } = useAuth();

  const handleSignOut = async () => {
    try {
      await signOut();
      router.replace("/(auth)/login");
    } catch (e) {
      console.warn("Sign out failed", e);
    }
  };

  return (
    <ImageBackground source={background} style={styles.container}>
      {/* ===== HEADER ===== */}
      <LinearGradient
        colors={["rgba(79,195,247,0.95)", "rgba(100,181,246,0.95)"]}
        style={styles.header}
      >
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.name}>James</Text>
            <Text style={styles.greeting}>Good Morning ☀️</Text>
            <Text style={styles.date}>Wednesday, 22 Oct</Text>
          </View>

          {/* Avatar + Logout */}
          <View style={styles.headerRight}>
            <View style={styles.avatarPlaceholder}>
              <Ionicons name="person" size={22} color="#4FC3F7" />
            </View>

            <TouchableOpacity
              onPress={handleSignOut}
              style={styles.logoutBtn}
              activeOpacity={0.7}
            >
              <Ionicons name="log-out-outline" size={22} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </LinearGradient>

      {/* ===== CONTENT ===== */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {/* ===== SUGGESTIONS ===== */}
        <View style={styles.card}>
          <SuggestionsCard />
        </View>

        {/* ===== UPCOMING EVENTS (REPLACED TODAY'S EVENT) ===== */}
        <View style={styles.card}>
          <UpcomingEvents />
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>
    </ImageBackground>
  );
}

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  header: {
    paddingTop: 60,
    paddingBottom: 40,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },

  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  name: {
    fontSize: 38,
    fontWeight: "900",
    color: "#fff",
  },

  greeting: {
    fontSize: 18,
    color: "#E3F2FD",
  },

  date: {
    fontSize: 14,
    color: "#E3F2FD",
    marginTop: 4,
  },

  avatarPlaceholder: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },

  logoutBtn: {
    backgroundColor: "rgba(0,0,0,0.25)",
    padding: 10,
    borderRadius: 20,
  },

  content: {
    paddingTop: 16,
  },

  card: {
    backgroundColor: "#fff",
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 22,
    padding: 16,
    elevation: 5,
  },
});
