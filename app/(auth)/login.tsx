// app/(auth)/login.tsx
import { useAuth, useSignIn } from "@clerk/clerk-expo";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuthApi } from "../hooks/authApi"; // <- your hook

// Expo auth / webbrowser
import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";

// -------------------- Constants --------------------
const USER_NAME_STORAGE_KEY = "authUserName";
const SECURE_KEYS = {
  expoPushToken: "pushToken.expo",
  devicePushToken: "pushToken.device", // saved earlier in App root
};

// -------------------- Types --------------------
interface OnboardedResponse {
  data: {
    is_onboarded: boolean;
    user_data: {
      user_name: string;
      sales_person_id?: string;
      email?: string;
    };
  };
  success: boolean;
  session_id?: string;
  execution_time?: number;
  error_message?: string | null;
}

interface RegisterTokenPayload {
  device_name: string;
  device_token: string;
  device_type: "android" | "ios" | "web" | "unknown";
}

// -------------------- Helpers --------------------

// Schedule a local noti (unchanged)
async function scheduleSignInNotification() {
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Sign In Attempt",
        body: "Want to see the leaderboard?",
        data: { action: "sign-in-attempt" },
        categoryIdentifier: "SIGN_IN_ATTEMPT",
      },
      trigger: null,
    });
  } catch (e) {
    console.warn("Failed to schedule notification", e);
  }
}

// Build a friendly device name (fallbacks included)
async function buildDeviceName() {
  try {
    const brand = Device.brand ?? "";
    const model = Device.modelName ?? "";
    const os = `${Platform.OS} ${Device.osVersion ?? ""}`.trim();
    const pieces = [brand, model, os].filter(Boolean);
    return pieces.length ? pieces.join(" ") : "Unknown Device";
  } catch {
    return "Unknown Device";
  }
}

// Try to get stored token; if missing, attempt to fetch device token now
async function getDevicePushTokenOrFetch(): Promise<string | null> {
  // 1) Prefer previously stored token (from App root)
  const stored = await SecureStore.getItemAsync(SECURE_KEYS.devicePushToken);
  if (stored) return stored;

  // 2) Fallback: fetch on-the-fly (works only on EAS/dev client, not Expo Go)
  try {
    const res = await Notifications.getDevicePushTokenAsync();
    const token = (res as any)?.data ?? null;
    if (token) {
      await SecureStore.setItemAsync(SECURE_KEYS.devicePushToken, token);
    }
    return token;
  } catch (e) {
    console.warn("Could not fetch device push token on demand:", e);
    return null;
  }
}

// Map device_type for your API
function getDeviceTypeForApi(): RegisterTokenPayload["device_type"] {
  if (Platform.OS === "android") return "android";
  if (Platform.OS === "ios") return "ios";
  return "unknown"; // their sample shows "web"; we’re on native here
}

// Send token to backend using your hook
async function registerTokenWithBackend(
  post: ReturnType<typeof useAuthApi>["post"]
) {
  try {
    const device_token = await getDevicePushTokenOrFetch();
    if (!device_token) {
      console.warn("[registerTokenWithBackend] No device token available; skipping API call.");
      return;
    }

    const payload: RegisterTokenPayload = {
      device_name: await buildDeviceName(),
      device_token,
      device_type: getDeviceTypeForApi(),
    };

    // Your endpoint: POST /notifications/register-token
    const resp = await post("/notifications/register-token", payload);
    console.log("Token registered with backend ✅", resp);
  } catch (e) {
    console.error("Failed to register device token with backend:", e);
  }
}

export default function Login() {
  const router = useRouter();
  const { signIn, setActive, isLoaded } = useSignIn();
  const { isSignedIn } = useAuth();
  const { get: authGet, post, isLoaded: authApiLoaded } = useAuthApi();

  const [emailAddress, setEmailAddress] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSignInDisabled, setIsSignInDisabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [userName, setUserName] = useState<string | null>(null);

  // If Clerk already signed in -> go to onboarding
  useEffect(() => {
    if (isLoaded && isSignedIn) {
      router.replace("/(onboard)/Onboard");
    }
  }, [isSignedIn, isLoaded, router]);

  // Notification category + response listener (runs once)
  useEffect(() => {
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
    ]).catch((e) => console.warn("Category register failed", e));

    (async () => {
      try {
        const { status } = await Notifications.requestPermissionsAsync();
        if (status !== "granted") {
          console.log("Notification permission not granted.");
        }
      } catch (err) {
        console.warn("Notification permission error", err);
      }
    })();

    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data || {};
      if (data.action === "sign-in-attempt" || response.actionIdentifier === "OK_ACTION") {
        router.push("/(tabs)/LeaderBoard");
      }
    });

    return () => sub.remove();
  }, [router]);

  // Fetch user data (local cache first, then API) after sign-in
  const fetchUserData = async () => {
    let storedName: string | null = null;

    try {
      storedName = await AsyncStorage.getItem(USER_NAME_STORAGE_KEY);
      if (storedName) {
        setUserName(storedName);
      } else {
        setUserName("User");
      }
    } catch (e) {
      console.error("Failed to read user name from storage:", e);
      setUserName("User");
    }

    if (!authGet) return;

    try {
      const data = (await authGet<OnboardedResponse>("preferences/is-onboarded")) as OnboardedResponse;

      if (data?.success && data.data?.user_data?.user_name) {
        const fetchedName = data.data.user_data.user_name;
        if (fetchedName) {
          setUserName(fetchedName);
          await AsyncStorage.setItem(USER_NAME_STORAGE_KEY, fetchedName);
        }
      } else {
        if (!storedName) {
          Alert.alert("API Error", data?.error_message || "Could not retrieve user name.");
          setUserName("Error Loading");
        }
      }
    } catch (err: any) {
      console.error("Failed to fetch user data via authApi:", err);
    }
  };

  // --- NEW: handle Google email-ai flow using expo-web-browser + expo-auth-session ---
  const handleEmailAiGoogleFlow = async () => {
    if (!authGet) {
      console.warn("authGet not available, skipping email-ai google flow.");
      return;
    }

    // Helper to request the /email-ai/auth/google URL from backend
    const fetchGoogleAuthUrl = async (): Promise<string | null> => {
      try {
        const urlResp = (await authGet("/email-ai/auth/google")) as any;
        if (urlResp?.success && urlResp?.data?.url) {
          return urlResp.data.url as string;
        } else {
          console.error("Failed to obtain Google auth URL from server:", urlResp);
          Alert.alert("Google Auth Error", urlResp?.error_message || "Could not obtain Google authorization URL.");
          return null;
        }
      } catch (err) {
        console.error("Error fetching Google auth URL:", err);
        Alert.alert("Google Auth Error", "Could not initiate Google authorization.");
        return null;
      }
    };

    // MAIN FLOW
    try {
      // 1) Try the callback endpoint first in case the backend already has a code/state (safe to call)
      let callbackResp: any = null;
      try {
        // backend may return success:false or 400 if no code/state present — we treat that as "no callback"
        callbackResp = (await authGet("/email-ai/auth/google/callback")) as any;
      } catch (err) {
        // network or 4xx/5xx — treat as missing code/state and continue to fetch the auth URL
        console.warn("Callback endpoint threw/failed (treating as missing code/state):", err);
        callbackResp = null;
      }

      if (callbackResp && callbackResp.success) {
        // backend already processed callback — nothing more to do
        console.log("Google callback already indicates success:", callbackResp);
        return;
      }

      // 2) Fetch the Google OAuth URL from backend
      const authUrl = await fetchGoogleAuthUrl();
      if (!authUrl) return;

      // 3) Build redirect URI that the in-app browser should return to.
            //    - For Expo usage, calling makeRedirectUri() without options will produce a usable redirect.
            //    - For production with custom scheme (myapp://), replace with AuthSession.makeRedirectUri({ scheme: 'myapp' })
            const redirectUri = AuthSession.makeRedirectUri();
            console.log("Using redirectUri for auth session:", redirectUri);

      // 4) Open in-app browser and wait for user to finish. This will return when a URL matching redirectUri is hit.
      const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUri);

      // result.type: 'success' | 'dismiss' | 'cancel'
      if (result.type === "success" && result.url) {
        // 5) Browser returned a redirect URL. Ask backend to finalize (exchange code/state).
        try {
          const callbackResult = (await authGet("/email-ai/auth/google/callback")) as any;
          if (callbackResult?.success) {
            Alert.alert("Google Connected", "Google authorization completed successfully.");
            console.log("Backend callback finalization success:", callbackResult);
          } else {
            console.warn("Backend callback finalization returned success:false:", callbackResult);
            Alert.alert("Google Auth", callbackResult?.error_message || "Authorization returned but server did not accept it.");
          }
        } catch (err) {
          console.error("Error calling callback after redirect:", err);
          Alert.alert("Google Auth", "Authorization returned but finalization failed. Try again.");
        }
      } else if (result.type === "dismiss" || result.type === "cancel") {
        // user dismissed or cancelled the in-app browser
        console.log("User dismissed/cancelled the in-app auth browser:", result);
        // optional: show an alert or silently return
      } else {
        // unexpected result — try the callback once just in case, else fallback to opening system browser
        console.log("Auth session returned unexpected result:", result);
        try {
          const maybeCallback = (await authGet("/email-ai/auth/google/callback")) as any;
          if (!maybeCallback?.success) {
            const supported = await Linking.canOpenURL(authUrl);
            if (supported) Linking.openURL(authUrl);
          }
        } catch (err) {
          console.warn("Fallback after unexpected auth session result failed:", err);
        }
      }
    } catch (e) {
      console.error("Unexpected error during email-ai google flow:", e);
      Alert.alert("Google Auth Error", "An unexpected error occurred while initiating Google authorization.");
    } finally {
      // ensure the in-app browser is dismissed on some platforms
      try {
        WebBrowser.dismissBrowser();
      } catch (ignore) {}
    }
  };

  const onSignInPress = async () => {
    await scheduleSignInNotification();

    if (!isLoaded) {
      console.warn("Clerk not loaded yet, ignoring sign-in attempt.");
      return;
    }
    if (isSignInDisabled) {
      console.warn("Sign-in button is currently disabled.");
      return;
    }
    setError("");
    if (!emailAddress || !password) {
      setError("Please enter both email and password.");
      return;
    }

    setLoading(true);
    try {
      const signInAttempt = await signIn.create({
        identifier: emailAddress,
        password,
      });

      if (signInAttempt.status === "complete") {
        await setActive({ session: signInAttempt.createdSessionId });

        // 1) Fetch user data (cache + API)
        await fetchUserData();

        // 2) Register device token with backend (uses your hook)
        //    We await here so failures are visible in logs before navigation.
        await registerTokenWithBackend(post);

        // 3) New: Call email-ai google flow which opens the in-app browser and finalizes callback
        await handleEmailAiGoogleFlow();

        // 4) Navigate
        router.replace("/(onboard)/Onboard");
      } else {
        setError("Sign-in process requires further verification steps.");
      }
    } catch (err: any) {
      console.error("Clerk Sign-in Error:", JSON.stringify(err, null, 2));
      const errorMessage =
        err?.errors?.[0]?.longMessage ||
        err?.errors?.[0]?.message ||
        "Invalid email or password. Please try again.";
      setError(errorMessage);

      setIsSignInDisabled(true);
      setTimeout(() => setIsSignInDisabled(false), 4000);
    } finally {
      setLoading(false);
    }
  };

  const buttonDisabled = !isLoaded || isSignInDisabled || loading;

  return (
    <KeyboardAvoidingView style={styles.wrapper} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.content}>
          <Image source={require("../../assets/images/loginImage.png")} style={styles.hero} resizeMode="contain" />
          <Text style={styles.title}>Sign In To Sail With AI</Text>

          {userName ? <Text style={{ marginBottom: 8, color: "#444" }}>Hello, {userName} 👋</Text> : null}

          <View style={styles.form}>
            <Text style={styles.label}>Email Address</Text>
            <View style={styles.inputRow}>
              <Text style={styles.leftIcon}>✉️</Text>
              <TextInput
                value={emailAddress}
                onChangeText={setEmailAddress}
                placeholder="you@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                style={styles.input}
                placeholderTextColor="#9aa0b0"
              />
            </View>

            <Text style={[styles.label, { marginTop: 16 }]}>Password</Text>
            <View style={styles.inputRow}>
              <Text style={styles.leftIcon}>🔒</Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Enter your password..."
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                style={styles.input}
                placeholderTextColor="#9aa0b0"
              />
              <Pressable onPress={() => setShowPassword((s) => !s)} style={styles.eyeBtn} hitSlop={{ top: 6, bottom: 6, left: 8, right: 8 }}>
                <Text style={styles.eyeText}>{showPassword ? "👁️" : "👁️‍🗨️"}</Text>
              </Pressable>
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <TouchableOpacity
              style={[styles.primaryButton, buttonDisabled && styles.disabledButton, { flexDirection: "row", justifyContent: "center", alignItems: "center" }]}
              onPress={onSignInPress}
              disabled={buttonDisabled}
            >
              {loading ? <ActivityIndicator color="#fff" style={{ marginRight: 8 }} /> : null}
              <Text style={styles.primaryText}>Sign In →</Text>
            </TouchableOpacity>

            <View style={styles.orRow}>
              <View style={styles.line} />
              <Text style={styles.orText}>or</Text>
              <View style={styles.line} />
            </View>

            <TouchableOpacity
              style={styles.googleBtn}
              onPress={() => {
                // You can optionally call the same email-ai flow from here if you want
                // e.g. call handleEmailAiGoogleFlow() directly to start OAuth without signin button
                Alert.alert("Google Sign-In", "Tap Sign In to run the Google email-AI flow (or wire a direct OAuth button).");
              }}
            >
              <Text>G</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// -------------------- Styles --------------------
const BLUE = "#0D47A1";
const LIGHT_BORDER = "#D9D9D9";
const INPUT_BG = "#fff";

const styles = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: "#FFFFFF" },
  container: {
    flexGrow: 1,
    alignItems: "center",
    paddingHorizontal: 28,
    paddingTop: 36,
    paddingBottom: 50,
  },
  content: {
    width: "100%",
    alignItems: "center",
  },
  hero: {
    width: "100%",
    height: 260,
    marginTop: 6,
    marginBottom: 18,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: BLUE,
    textAlign: "center",
    marginBottom: 18,
  },
  form: {
    width: "100%",
    alignItems: "center",
  },
  label: {
    width: "100%",
    color: BLUE,
    fontWeight: "600",
    marginBottom: 8,
    paddingLeft: 12,
  },
  inputRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 2,
    borderColor: LIGHT_BORDER,
    borderRadius: 28,
    paddingHorizontal: 12,
    backgroundColor: INPUT_BG,
    height: 52,
  },
  leftIcon: {
    fontSize: 18,
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 10,
    color: "#222",
  },
  eyeBtn: {
    marginLeft: 8,
    padding: 6,
  },
  eyeText: {
    fontSize: 18,
  },
  primaryButton: {
    marginTop: 18,
    backgroundColor: BLUE,
    width: "86%",
    height: 52,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
  },
  disabledButton: {
    opacity: 0.6,
  },
  primaryText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  orRow: {
    width: "86%",
    marginTop: 18,
    flexDirection: "row",
    alignItems: "center",
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: "#e6e6e6",
  },
  orText: {
    marginHorizontal: 12,
    color: "#9aa0b0",
    fontSize: 13,
  },
  googleBtn: {
    marginTop: 18,
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: LIGHT_BORDER,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
  },
  linksRow: {
    flexDirection: "row",
    marginTop: 18,
    alignItems: "center",
  },
  smallText: {
    color: "#7b7b8a",
  },
  linkText: {
    color: BLUE,
    fontWeight: "600",
  },
  errorText: {
    marginTop: 12,
    color: "red",
    fontSize: 14,
    textAlign: "center",
    width: "100%",
  },
});
