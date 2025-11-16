// app/(auth)/(onboard)/FinalWelcomeScreen.tsx
import React from "react";
import { Image, SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface FinalWelcomeScreenProps {
  next: () => void;
}

export default function FinalWelcomeScreen({ next }: FinalWelcomeScreenProps) {
  return (
    <SafeAreaView style={styles.container}>
      {/* Top Section: Image Area */}
      <View style={styles.topImageContainer}>
        <Image 
          // Assuming 'welocomeOnboard.png' is a typo and should be 'welcomeOnboard.png'
          source={require("../../assets/images/welocomeOnboard.png")} 
          style={styles.image} 
          resizeMode="contain" 
        />
      </View>

      {/* Bottom Section: Text and Button Area */}
      <View style={styles.bottomContentContainer}>
        <View style={styles.center}>
          {/* Enforced line break for visual match */}
          <Text style={styles.title}>Welcome To{"\n"}Sail With AI !</Text>
          <Text style={styles.subtitle}>Let’s setup your game plan</Text>
        </View>

        <View style={styles.footer}>
          <TouchableOpacity style={styles.cta} onPress={next}>
            <Text style={styles.ctaTxt}>Get Started →</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Consolidated outer container
  container: { 
    flex: 1, 
    backgroundColor: "#fff" 
  },

  // Top Section: Image Area (55% height)
  topImageContainer: {
    flex: 1.5, // ~60% of vertical space
    justifyContent: 'flex-start',
    alignItems: 'center',
    backgroundColor: '#fff', 
  },
  image: { 
    width: "100%", 
    height: "100%",
  },

  // Bottom Section: Text and Button Area (40% height)
  bottomContentContainer: {
    flex: 1, // ~40% of vertical space
    backgroundColor: "#fff", 
    paddingHorizontal: 30, 
    justifyContent: 'space-between',
  },
  
  // Center Text Styles
  center: {
    alignItems: "center",
  },
  title: {
    fontFamily: 'Urbanist', 
    fontSize: 32, // Large and impactful
    fontWeight: "800", // Extra bold
    color: "#000000", // Black for impact
    textAlign: "center",
    lineHeight: 40,
    marginBottom: 5,
  },
  subtitle: {
    fontFamily: 'Urbanist', 
    color: "#7f8a99", // Gray for secondary text (consistent with other onboarding screens)
    marginTop: 8,
    fontSize: 18, // Slightly smaller than user's 20, but looks better
    textAlign: "center",
  },
  
  // Footer Button Styles
  footer: {
    marginBottom: 80, // Reduced margin to bring it closer to the bottom
    width: "100%",
    alignItems: "center",
  },
  cta: {
    backgroundColor: "#1E4DB3",
    paddingVertical: 14,
    borderRadius: 30,
    width: "60%",
    maxWidth: 350,
    justifyContent: "center",
    alignItems: "center",
    // Shadow applied for depth, matching the other buttons
    shadowColor: "#1E4DB3",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 6,
  },
  ctaTxt: {
    fontFamily: 'Urbanist', 
    color: "#fff",
    fontWeight: "700",
    fontSize: 18,
  },
});