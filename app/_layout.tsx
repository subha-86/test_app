// App.tsx (or _layout.tsx)

import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { StatusBar } from "expo-status-bar";
import React, { JSX, useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, Text, TouchableOpacity } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

// Clerk + auth
import { ClerkProvider, getClerkInstance, useAuth } from "@clerk/clerk-expo";

// Network logger (native lib)
import NetworkLogger, { startNetworkLogging } from "react-native-network-logger";

// Import interceptor from project root (adjust path if your project differs)
import { setupClerkInterceptor } from "./hooks/apiClient";

// env key (may be undefined if not set)
const PUBLISHABLE_KEY = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;

// === Casted NetworkLogger for TS when passing debug props like onClose ===
// Localized cast to avoid global any spread.
const NetworkLoggerAny = NetworkLogger as unknown as React.ComponentType<any>;

// === Notification handler UI behavior ===
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// === Secure token cache (already used by Clerk) ===
export const tokenCache = {
  async getToken(key: string): Promise<string | null> {
    try {
      const val = await SecureStore.getItemAsync(key);
      return val;
    } catch (err) {
      console.warn("[tokenCache.getToken] SecureStore get error:", err);
      return null;
    }
  },
  async saveToken(key: string, value: string): Promise<void> {
    try {
      await SecureStore.setItemAsync(key, value);
    } catch (err) {
      console.warn("[tokenCache.saveToken] SecureStore set error:", err);
    }
  },
};

// === Keys for storing push tokens ===
const SECURE_KEYS = {
  expoPushToken: "pushToken.expo",
  devicePushToken: "pushToken.device", // FCM on Android, APNs on iOS
};

/**
 * A small fallback UI shown when critical config is missing.
 */
function MissingKeyScreen({ message }: { message: string }) {
  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.center}>
      <Text style={styles.title}>Configuration error</Text>
      <Text style={styles.message}>{message}</Text>
    </SafeAreaView>
  );
}

/**
 * InitialLayout handles routing based on authentication status.
 * Also forces a fresh token on Android once we detect a signed-in session (prevents stale token issues).
 *
 * IMPORTANT: when already signed in we navigate IMMEDIATELY to the home route;
 * token refresh (Android) runs in background after navigation to avoid UI lag.
 */
function InitialLayout() {
  const { isLoaded, isSignedIn } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  const navigatedRef = useRef(false);

  useEffect(() => {
    const eject = setupClerkInterceptor();
    return () => {
      try {
        eject();
      } catch {}
    };
  }, []);

  useEffect(() => {
    // Wait until Clerk auth state is loaded
    if (!isLoaded) return;
    // Prevent double navigation
    if (navigatedRef.current) return;

    const inAuthGroup = segments[0] === "(auth)";

    const handleSignedIn = () => {
      // Navigate immediately — do not await token refresh to avoid UI lag.
      navigatedRef.current = true;
      router.replace("/(tabs)");

      // On Android, still refresh the token, but do it in background (fire-and-forget).
      if (Platform.OS === "android") {
        void (async () => {
          try {
            const clerk = getClerkInstance();
            // attempt a forced token refresh; don't block navigation
            await clerk.session?.getToken({ skipCache: true });
            console.debug("[_layout] Android: background token refresh succeeded");
          } catch (err) {
            console.warn("[_layout] Android background token refresh failed:", err);
          }
        })();
      }
    };

    const handleSignedOut = () => {
      navigatedRef.current = true;
      router.replace("/(auth)/login");
    };

    if (isSignedIn) {
      if (!inAuthGroup) handleSignedIn();
    } else {
      if (!inAuthGroup) handleSignedOut();
    }
  }, [isLoaded, isSignedIn, segments, router]);

  return (
    <Stack>
      <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="(onboard)" options={{ headerShown: false }} />
      <Stack.Screen name="+not-found" />
    </Stack>
  );
}

export default function App(): JSX.Element {
  const router = useRouter();
  const [showNetworkLogger, setShowNetworkLogger] = useState(false);

  useEffect(() => {
    // Start network logging
    try {
      startNetworkLogging();
      console.log("[NetworkLogger] started");
    } catch (e) {
      console.warn("[NetworkLogger] failed to start (native module missing?)", e);
    }

    // 1. Register for push notifications (also saves tokens locally)
    registerForPushNotificationsAsync();

    // 2. Define notification category
    Notifications.setNotificationCategoryAsync("SIGN_IN_ATTEMPT", [
      {
        identifier: "OK_ACTION",
        buttonTitle: "OK",
        options: { opensAppToForeground: true },
      },
      {
        identifier: "DISMISS_ACTION",
        buttonTitle: "Dismiss",
        options: { opensAppToForeground: true },
      },
    ]);

    const notificationListener = Notifications.addNotificationReceivedListener((notification) => {
      console.log("Notification received in foreground:", notification.request.content.title);
    });

    const responseListener = Notifications.addNotificationResponseReceivedListener((response) => {
      const actionIdentifier = response.actionIdentifier;
      const notificationTitle = response.notification.request.content.title;

      console.log("Notification response received. Action:", actionIdentifier, "for:", notificationTitle);

      if (actionIdentifier === "OK_ACTION" || actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) {
        router.replace("/(tabs)/LeaderBoard");
        console.log("Navigating to home due to OK/default tap action.");
      } else if (actionIdentifier === "DISMISS_ACTION") {
        router.replace("/(auth)/login");
        console.log("Navigating to login due to Dismiss action.");
      }

      // fallback navigation if neither matched
      router.replace("/(tabs)");
    });

    return () => {
      notificationListener.remove();
      responseListener.remove();
    };
  }, [router]);

  // If the publishable key is missing — show fallback (still inside SafeAreaProvider below)
  if (!PUBLISHABLE_KEY) {
    return (
      <SafeAreaProvider>
        <StatusBar style="dark" translucent={true} />
        <MissingKeyScreen message="Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY — add it to your .env" />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" translucent={true} />

      <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1 }}>
        <ClerkProvider publishableKey={PUBLISHABLE_KEY} tokenCache={tokenCache}>
          <InitialLayout />

          {/* Floating dev button to open Network Logger */}
          <TouchableOpacity
            accessibilityLabel="Open network logger"
            onPress={() => setShowNetworkLogger((v) => !v)}
            style={styles.fab}
          >
            <Text style={styles.fabText}>Net</Text>
          </TouchableOpacity>

          {/* Network logger UI — rendered on top when toggled */}
          {showNetworkLogger && (
            <NetworkLoggerAny
              onClose={() => {
                // allow the logger to be closed via provided callback
                setShowNetworkLogger(false);
              }}
            />
          )}
        </ClerkProvider>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

/**
 * Registers for notifications, obtains both Expo Push Token and device token,
 * and saves them securely to local storage (SecureStore).
 *
 * - Expo Push Token -> SECURE_KEYS.expoPushToken
 * - Device Push Token (FCM on Android / APNs on iOS) -> SECURE_KEYS.devicePushToken
 */
async function registerForPushNotificationsAsync() {
  let expoPushToken: string | undefined;
  let devicePushToken: string | undefined;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("myNotificationChannel", {
      name: "A channel is needed for the permissions prompt to appear",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#FF231F7C",
    });
  }

  if (!Device.isDevice) {
    console.log("Must use physical device for Push Notifications");
    return;
  }

  // Permissions
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== "granted") {
    console.error("Failed to get push token for push notification!");
    return;
  }

  // --- Expo Push Token (Expo push service) ---
  try {
    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ??
      (Constants as any)?.easConfig?.projectId ??
      undefined;

    const expoTokenResponse = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);

    expoPushToken = expoTokenResponse.data;
    console.log("Expo push token:", expoPushToken);

    if (expoPushToken) {
      await SecureStore.setItemAsync(SECURE_KEYS.expoPushToken, expoPushToken);
      console.log("Expo push token saved to SecureStore ✅");
    }
  } catch (e) {
    console.warn("Expo push token error:", e);
  }

  // --- Device Push Token (FCM on Android / APNs on iOS) ---
  try {
    const deviceTokenResponse = await Notifications.getDevicePushTokenAsync();
    devicePushToken = deviceTokenResponse.data;
    console.log(`Device push token (${Platform.OS === "android" ? "FCM" : "APNs"}):`, devicePushToken);

    if (devicePushToken) {
      await SecureStore.setItemAsync(SECURE_KEYS.devicePushToken, devicePushToken);
      console.log("Device push token saved to SecureStore ✅");
    }
  } catch (e) {
    console.warn("Device push token error:", e);
  }

  return { expoPushToken, devicePushToken };
}

// === Optional helpers to access stored tokens later ===
export async function getStoredExpoPushToken() {
  return SecureStore.getItemAsync(SECURE_KEYS.expoPushToken);
}
export async function getStoredDevicePushToken() {
  return SecureStore.getItemAsync(SECURE_KEYS.devicePushToken);
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  title: { fontSize: 18, fontWeight: "700", marginBottom: 12 },
  message: { fontSize: 14, color: "#444", textAlign: "center" },
  fab: {
    position: "absolute",
    right: 16,
    bottom: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#111",
    alignItems: "center",
    justifyContent: "center",
    elevation: 6,
    zIndex: 1000,
  },
  fabText: { color: "#fff", fontWeight: "700" },
});
