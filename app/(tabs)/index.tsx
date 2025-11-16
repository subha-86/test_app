import { useAuth } from "@clerk/clerk-expo";
import { EvilIcons, Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location"; // NEW
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react"; // CHANGED
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from "react-native";

import logo from "../../assets/images/logo.png";
import DailyTasks from "../component/DailyTasks";
import MetricsRow from "../component/MetricsRow";
import StatisticsCard from "../component/StatisticsCard";
import StreakCircle from "../component/StreakCircle";
import SuggestionsCard from "../component/SuggestionsCard";
import UpcomingEvents from "../component/UpcomingEvents";
import WeekPills from "../component/WeekPills";
import { useAuthApi } from "../hooks/authApi";

const USER_NAME_STORAGE_KEY = "authUserName";
const LOCATION_STORAGE_KEY = "dashboardLocationLabel"; // NEW

interface OnboardedResponse {
  data: {
    is_onboarded: boolean;
    user_data: {
      user_name: string;
      sales_person_id: string;
      email: string;
    };
  };
  success: boolean;
  session_id: string;
  execution_time: number;
  error_message: string | null;
}

export default function Home() {
  const { signOut } = useAuth();
  const router = useRouter();
  const { get,del, isLoaded } = useAuthApi();

  const [userName, setUserName] = useState<string>("Loading...");

  // NEW: dynamic date & location state
  const [dateText, setDateText] = useState<string>("—");
  const [locationText, setLocationText] = useState<string>("Locating…");

  // NEW: format today like "April 21, Friday" in the device timezone
  const formatToday = useMemo(() => {
    const now = new Date();
    const formatted = new Intl.DateTimeFormat(undefined, {
      month: "long",
      day: "numeric",
      weekday: "long"
    }).format(now);
    // Output like "Friday, April 21" – rearrange to "April 21, Friday"
    const parts = new Intl.DateTimeFormat(undefined, {
      month: "long",
      day: "numeric",
      weekday: "long"
    }).formatToParts(now);
    const month = parts.find(p => p.type === "month")?.value ?? "";
    const day = parts.find(p => p.type === "day")?.value ?? "";
    const weekday = parts.find(p => p.type === "weekday")?.value ?? "";
    return `${month} ${day}, ${weekday}`;
  }, []);

  useEffect(() => {
    setDateText(formatToday); // set once on mount
  }, [formatToday]);

  // --- LOGOUT HANDLER ---
  const handleSignOut = async () => {
    try {

            await del("/user/delete-cookies"); 

            await AsyncStorage.clear();

      await signOut();

      router.replace("/(auth)");
    } catch (e) {
      console.error("Error during sign out and cleanup:", e);
      router.replace("/(auth)");
    }
  };

  // --- API CALL AND STORAGE LOGIC ---
  useEffect(() => {
    if (!isLoaded) {
      setUserName("Loading...");
      return;
    }

    const fetchUserData = async () => {
      let storedName: string | null = null;

      try {
        storedName = await AsyncStorage.getItem(USER_NAME_STORAGE_KEY);
        if (storedName) setUserName(storedName);
        else setUserName("User");
      } catch (e) {
        console.error("Failed to read user name from storage:", e);
        setUserName("User");
      }

      try {
        const data = (await get("preferences/is-onboarded")) as OnboardedResponse;

        if (data?.success && data.data?.user_data?.user_name) {
          const fetchedName = data.data.user_data.user_name;
          if (fetchedName) {
            setUserName(fetchedName);
            await AsyncStorage.setItem(USER_NAME_STORAGE_KEY, fetchedName);
          }
        } else if (!storedName) {
          Alert.alert("API Error", data.error_message || "Could not retrieve user name.");
          setUserName("Error Loading");
        }
      } catch (error: any) {
        console.error("Failed to fetch user data:", error);
        if (error.message?.includes("Clerk Auth not loaded")) {
          setUserName("Auth Init Error");
          return;
        }
        if (!storedName) {
          Alert.alert("Error", "Failed to connect to the server or load user data. Check network.");
          setUserName("Error Loading");
        }
      }
    };

    fetchUserData();
  }, [get, isLoaded]);

  // NEW: Location retrieval with reverse geocoding + caching
  useEffect(() => {
    let cancelled = false;

    const loadCachedLocation = async () => {
      const cached = await AsyncStorage.getItem(LOCATION_STORAGE_KEY);
      if (cached && !cancelled) setLocationText(cached);
    };

    const fetchLocation = async () => {
      try {
        // Step 1: ask permission
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
          if (!cancelled) {
            setLocationText("Location off");
          }
          return;
        }

        // Step 2: get position (coarse is fine)
        const position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced
        });

        // Step 3: reverse geocode to a friendly label
        const results = await Location.reverseGeocodeAsync({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        });

        const first = results[0];
        let label = "Unknown location";
        if (first) {
          // Prefer subregion/locality, then city, then region
          const area =
            first.district ||
            first.subregion ||
            first.name ||
            first.city ||
            first.region ||
            "";
          const city = first.city || first.subregion || first.region || "";
          const parts = [area, city].filter(Boolean);
          label = parts.length ? Array.from(new Set(parts)).join(", ") : "Unknown location";
        }

        if (!cancelled) {
          setLocationText(label);
          await AsyncStorage.setItem(LOCATION_STORAGE_KEY, label);
        }
      } catch (err) {
        console.log("Location error:", err);
        if (!cancelled) setLocationText("Location unavailable");
      }
    };

    loadCachedLocation(); // show cached quickly
    fetchLocation();      // refresh in background

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <View style={styles.pageContainer}>
      <ScrollView
        style={styles.page}
        contentContainerStyle={{ paddingBottom: 50 }}
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={["#0B3B7A", "#1669B9"]}
          start={{ x: 1, y: 1 }}
          end={{ x: 0, y: 0 }}
          style={styles.topCard}
        >
          <View style={styles.topHeader}>
            <Image source={logo} style={styles.logo} />
            <View style={{ marginLeft: 12, flex: 1 }}>
              <Text style={styles.welcome}>WELCOME BACK!!</Text>
              <Text style={styles.username}>{userName}</Text>
            </View>

            <TouchableOpacity style={styles.logoutButton} onPress={handleSignOut}>
              <Ionicons name="log-out-outline" size={28} color="#F5F7FA" />
            </TouchableOpacity>
          </View>

          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <EvilIcons name="calendar" size={33} color="#dbe9ff" />
              {/* CHANGED: dynamic date */}
              <Text style={styles.metaText}>{dateText}</Text>
            </View>

            <View style={styles.metaItem}>
              <EvilIcons name="location" size={33} color="#dbe9ff" />
              {/* CHANGED: dynamic location */}
              <Text style={styles.metaText} numberOfLines={1}>
                {locationText}
              </Text>
            </View>
          </View>

          <View style={styles.topBody}>
            <View style={styles.streakRow}>
              <View style={styles.streakCircleWrap}>
                <StreakCircle value={7} size={84} />
              </View>

              <View style={styles.streakRight}>
                <View style={styles.streakTextWrap}>
                  <Text style={styles.streakText}>
                    You have interacted with customers for 7 days !!
                  </Text>
                </View>
                <WeekPills />
              </View>
            </View>
          </View>
        </LinearGradient>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.metricsScroll}
          contentContainerStyle={{ paddingHorizontal: 18 }}
        >
          <MetricsRow />
        </ScrollView>

        <View style={styles.content}>
          <StatisticsCard />
          <SuggestionsCard />
          <UpcomingEvents />
          <DailyTasks />
        </View>
      </ScrollView>

      <TouchableOpacity
        style={styles.floatingButton}
        onPress={() => router.push("/VisitingCardScanner")}
        activeOpacity={0.8}
      >
        <Ionicons name="scan-circle" size={30} color="#F5F7FA" />
        <Text style={styles.fabLabel}>Scan VCard</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  pageContainer: { flex: 1, backgroundColor: "#f4f7fb" },
  page: { flex: 1 },

  topCard: {
    backgroundColor: "#0b3b7a",
    paddingTop: 20,
    paddingBottom: 40,
    paddingHorizontal: 16,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20
  },
  topHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  logo: { width: 50, aspectRatio: 1, resizeMode: "contain", borderRadius: 8 },
  welcome: { color: "#F5F7FA", fontWeight: "bold", fontSize: 20, paddingTop: 10 },
  username: { color: "#F5F7FA", fontWeight: "bold", fontSize: 20 },

  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 1
  },
  metaText: {
    color: "#dbe9ff",
    fontSize: 14,
    marginLeft: 6,
    flexShrink: 1,
    maxWidth: 170 // helps avoid overlap on smaller screens
  },

  topBody: { marginTop: 12 },
  metricsScroll: { marginTop: -26, paddingVertical: 8 },
  content: { paddingHorizontal: 18, paddingTop: 18 },
  logoutButton: { padding: 8 },

  streakRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    columnGap: 12
  },
  streakCircleWrap: {
    width: 84,
    height: 84,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12
  },
  streakRight: { flex: 1, flexDirection: "column", justifyContent: "center" },
  streakText: { color: "#F5F7FA", fontSize: 14, lineHeight: 20, fontWeight: "700" },
  streakTextWrap: { marginBottom: 8, paddingRight: 8 },

  floatingButton: {
    position: "absolute",
    bottom: 30,
    right: 20,
    backgroundColor: "#38A169",
    borderRadius: 30,
    paddingVertical: 10,
    paddingHorizontal: 15,
    flexDirection: "row",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8
  },
  fabLabel: {
    color: "#F5F7FA",
    fontSize: 16,
    fontWeight: "bold",
    marginLeft: 8
  }
});
