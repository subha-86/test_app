// app/(auth)/login.tsx
import { useAuth, useSignIn } from "@clerk/clerk-expo";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";
import { useAuthApi } from "../hooks/authApi";

const USER_NAME_STORAGE_KEY = "authUserName";
const USER_BASIC_DATA_KEY = "authUserBasicData";

const SECURE_KEYS = {
  devicePushToken: "pushToken.device",
};

const isExpoGo = Constants.appOwnership === "expo";

/* ================= TYPES ================= */
interface OnboardedResponse {
  success: boolean;
  data: {
    is_onboarded: boolean;
    user_data: {
      user_name: string;
    };
  };
}

/* ================= HELPERS ================= */

async function buildDeviceName() {
  try {
    return `${Device.brand ?? ""} ${Device.modelName ?? ""}`.trim();
  } catch {
    return "Unknown Device";
  }
}

async function registerTokenWithBackend(
  post: ReturnType<typeof useAuthApi>["post"]
) {
  if (isExpoGo) {
    console.log("🔕 Skipping push token (Expo Go)");
    return;
  }

  try {
    const token = await Notifications.getDevicePushTokenAsync();
    await SecureStore.setItemAsync(
      SECURE_KEYS.devicePushToken,
      token.data
    );

    await post("/notifications/register-token", {
      device_name: await buildDeviceName(),
      device_token: token.data,
      device_type: Platform.OS === "ios" ? "ios" : "android",
    });
  } catch (e) {
    console.warn("Push token registration skipped:", e);
  }
}

/* ================= COMPONENT ================= */

export default function Login() {
  const router = useRouter();
  const { signIn, setActive, isLoaded } = useSignIn();
  const { isSignedIn } = useAuth();
  const { get: authGet, post } = useAuthApi();

  const [emailAddress, setEmailAddress] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [userName, setUserName] = useState<string | null>(null);

  /* ================= FETCH USER DATA ================= */

  const fetchUserData = async (): Promise<boolean> => {
    try {
      const res = (await authGet(
        "preferences/is-onboarded"
      )) as OnboardedResponse;

      if (res?.success && res.data?.user_data?.user_name) {
        setUserName(res.data.user_data.user_name);
        await AsyncStorage.setItem(
          USER_NAME_STORAGE_KEY,
          res.data.user_data.user_name
        );
        await AsyncStorage.setItem(
          USER_BASIC_DATA_KEY,
          JSON.stringify(res.data.user_data)
        );
      }

      return Boolean(res?.data?.is_onboarded);
    } catch (e) {
      console.error("User fetch failed:", e);
      return false;
    }
  };

  /* ================= AUTO ROUTE IF SIGNED IN ================= */

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;

    (async () => {
      const onboarded = await fetchUserData();
      router.replace(onboarded ? "/(tabs)" : "/(onboard)/Onboard");
    })();
  }, [isLoaded, isSignedIn]);

  /* ================= SIGN IN ================= */

  const onSignInPress = async () => {
    if (!emailAddress || !password) {
      setError("Please enter email and password");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const result = await signIn.create({
        identifier: emailAddress,
        password,
      });

      if (result.status === "complete") {
        await setActive({ session: result.createdSessionId });

        const onboarded = await fetchUserData();
        await registerTokenWithBackend(post);

        router.replace(onboarded ? "/(tabs)" : "/(onboard)/Onboard");
      }
    } catch (err: any) {
      setError(
        err?.errors?.[0]?.longMessage ??
          "Invalid credentials. Try again."
      );
    } finally {
      setLoading(false);
    }
  };

  /* ================= UI ================= */

  return (
    <KeyboardAvoidingView
      style={styles.wrapper}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <Image
          source={require("../../assets/images/pic.png")}
          style={styles.hero}
        />

        <Text style={styles.title}>Sign In To Sail With AI</Text>

        {userName && <Text>Hello, {userName} </Text>}

        <TextInput
          style={styles.input}
          placeholder="Email"
          value={emailAddress}
          onChangeText={setEmailAddress}
        />

        <View style={styles.passwordRow}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="Password"
            secureTextEntry={!showPassword}
            value={password}
            onChangeText={setPassword}
          />
          <Pressable onPress={() => setShowPassword(!showPassword)}>
            <Text>{showPassword ? "hide" : "show"}</Text>
          </Pressable>
        </View>

        {error && <Text style={styles.error}>{error}</Text>}

        <TouchableOpacity
          style={styles.button}
          onPress={onSignInPress}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Sign In →</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: "#fff" },
  container: {
    padding: 24,
    alignItems: "center",
  },
  hero: { width: "100%", height: 260, resizeMode: "contain" },
  title: { fontSize: 22, fontWeight: "700", marginVertical: 16 },
  input: {
    width: "100%",
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginVertical: 8,
  },
  passwordRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  button: {
    backgroundColor: "#0D47A1",
    padding: 14,
    borderRadius: 24,
    width: "100%",
    alignItems: "center",
    marginTop: 16,
  },
  buttonText: { color: "#fff", fontWeight: "600" },
  error: { color: "red", marginTop: 8 },
});
