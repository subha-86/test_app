// app/(auth)/(onboard)/WelcomeScreen.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useEffect, useState } from "react";
import { Image, SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface WelcomeScreenProps {
  next: () => void;
  prev: () => void;
  step: number;
  totalSteps: number;
}

const USER_NAME_STORAGE_KEY = "authUserName"; 

export default function WelcomeScreen({ next, prev, step, totalSteps }: WelcomeScreenProps) {
  // Calculate progress: current step / total steps. (Step 1 is index 0)
  const progress = ((step) / totalSteps) * 100;

  const [userName, setUserName] = useState<string | null>(null);
  const [loadingName, setLoadingName] = useState<boolean>(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(USER_NAME_STORAGE_KEY);
        if (!mounted) return;

        if (stored && stored.trim().length > 0) {
          // Capitalize the first letter of the name for better presentation
          const capitalized = stored.charAt(0).toUpperCase() + stored.slice(1);
          setUserName(capitalized);
        } else {
          setUserName("User"); // fallback if nothing stored
        }
      } catch (err) {
        console.warn("Failed to load user name from storage:", err);
        if (mounted) setUserName("User");
      } finally {
        if (mounted) setLoadingName(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const displayName = loadingName ? "…" : userName ?? "User";

  return (
    <SafeAreaView style={styles.container}>
      {/* Progress Bar Implementation */}
      <View style={styles.progressBackground}>
        <View style={[styles.progressFill, { width: `${progress}%` }]} />
      </View>

      {/* Top Content Row: Avatar and Text */}
      <View style={styles.topRow}>
        <View style={styles.avatar} />
        
        <View style={styles.textWrap}>
          <Text style={styles.title}>Welcome,</Text>
          <Text style={[styles.title, styles.username]}>{displayName}</Text>
          <Text style={styles.subtitle}>
            We’re setting up your preferences for a personalized experience.
          </Text>
        </View>
      </View>

      {/* Main Image */}
      <Image
        source={require("../../assets/images/wcuser.png")}
        style={styles.image}
        resizeMode="contain"
      />

      {/* Footer Navigation */}
      <View style={styles.footer}>
        {/* This is the first step, so 'Prev' should ideally not be shown or be disabled */}
        <TouchableOpacity onPress={prev}>
          <Text style={[styles.prevTxt, step === 1 && { opacity: 0 }]}>← Prev</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.nextBtn} onPress={next}>
          <Text style={styles.nextTxt}>Next →</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    paddingHorizontal: 20, // Use paddingHorizontal for the container
    backgroundColor: "#fff", 
    justifyContent: 'space-between',
    paddingVertical: 40,
  },
  
  // --- Progress Bar Styles ---
  progressBackground: { 
    height: 4, 
    width: "100%", 
    backgroundColor: "#e7eefb", 
    borderRadius: 4, 
    marginTop: 20, // Keep margin from the top of SafeAreaView
    marginBottom: 40, // Add more space before the header
    paddingHorizontal: 0, // Ensure no horizontal padding here
  },
  progressFill: { 
    height: 4, 
    backgroundColor: "#1E4DB3", 
    borderRadius: 4 
  },
  
  // --- Text & Avatar Layout ---
  topRow: { 
    flexDirection: "row", 
    alignItems: "flex-start",
    // paddingHorizontal: 10, // Removed since the container has paddingHorizontal: 20
  },
  avatar: { 
    width: 56, 
    height: 56, 
    borderRadius: 28, 
    backgroundColor: "#1E4DB3", 
    marginRight: 15,
    marginTop: 4, // Align avatar slightly down with the title text
  },
  textWrap: { 
    flex: 1, 
    alignItems: "flex-start",
  },
  
  // --- Text Styles ---
  title: { 
    fontFamily: 'Urbanist',
    fontSize: 28,
    fontWeight: "800", 
    color: "#0D47A1", 
    textAlign: "left",
    lineHeight: 32, // Tighter line height for the titles
  },
  username: { 
    marginTop: 0, 
    lineHeight: 32,
  },
  subtitle: { 
    marginTop: 12, 
    color: "#7f8a99", 
    textAlign: "left", 
    fontSize: 16,
  },
  
  // --- Image Style ---
  image: { 
    width: "100%", 
    height: 350, // Slightly increased height for better visual balance
    marginTop: 24, 
    flexGrow: 1, // Allow image to take available space
    marginBottom: 24,
  },
  
  // --- Footer Button Styles ---
  footer: { 
    flexDirection: "row", 
    justifyContent: "space-between", 
    alignItems: "center",
    paddingHorizontal: 10,
    marginBottom: 40, // Reduced margin to align closer to the bottom
  },
  prevTxt: { 
    fontFamily: 'Urbanist',
    color: "#333",
    fontSize: 16,
    fontWeight: '600',
  },
  nextBtn: { 
    backgroundColor: "#1E4DB3",
    paddingHorizontal: 25,
    paddingVertical: 14,
    borderRadius: 30,
    minWidth: 120,
    justifyContent: 'center',
    alignItems: 'center',
  },
  nextTxt: { 
    fontFamily: 'Urbanist',
    color: "#fff", 
    fontWeight: "700",
    fontSize: 16,
  },
});