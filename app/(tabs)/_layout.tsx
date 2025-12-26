// app/(tabs)/_layout.tsx

import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import React from "react";
import { Platform, StyleSheet, Text, View } from "react-native";

function TabItem({
  focused,
  icon,
  label,
}: {
  focused: boolean;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <View style={styles.tabItem}>
      <View
        style={[
          styles.iconContainer,
          focused && styles.iconContainerActive,
        ]}
      >
        {icon}
      </View>

      <Text
        numberOfLines={1}
        ellipsizeMode="tail"
        style={[styles.label, focused && styles.labelActive]}
      >
        {label}
      </Text>
    </View>
  );
}


export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarStyle: styles.tabBar,
      }}
    >
      
      {/* Customers */}
      <Tabs.Screen
        name="customer"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabItem
              focused={focused}
              label="Customers"
              icon={
                <MaterialCommunityIcons
                  name="account-search"
                  size={26}
                  color="#ffffff"
                />
              }
            />
          ),
        }}
      />

      {/* Dashboard */}
      <Tabs.Screen
        name="index"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabItem
              focused={focused}
              label="Dashboard"
              icon={
                <Ionicons
                  name="heart"
                  size={26}
                  color="#ffffff"
                />
              }
            />
          ),
        }}
      />

      {/* Scanner */}
      <Tabs.Screen
        name="VisitingCardScanner"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabItem
              focused={focused}
              label="Scanner"
              icon={
                <Ionicons
                  name="camera"
                  size={26}
                  color="#ffffff"
                />
              }
            />
          ),
        }}
      />

     
      {/* Calendar */}
<Tabs.Screen
  name="prePlanCalander"
  options={{
    tabBarIcon: ({ focused }) => (
      <TabItem
        focused={focused}
        label="Calendar"
        icon={
          <Ionicons
            name="calendar"
            size={26}
            color="#ffffff"
          />
        }
      />
    ),
  }}
/>

      {/* Leaderboard */}
      <Tabs.Screen
        name="LeaderBoard"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabItem
              focused={focused}
              label="Leaderboard"
              icon={
                <Ionicons
                  name="trophy"
                  size={26}
                  color="#ffffff"
                />
              }
            />
          ),
        }}
      />
      

      Hidden routes
      <Tabs.Screen name="calls" options={{ href: null }} />
      <Tabs.Screen name="Emails" options={{ href: null }} />
       <Tabs.Screen name="Action" options={{ href: null }} />
        <Tabs.Screen name="actions" options={{ href: null }} />
        <Tabs.Screen
  name="pre-plan"
  options={{
    href: null,
    tabBarStyle: { display: "none" }, // ✅ HIDE TAB BAR ONLY HERE
  }}
/>
<Tabs.Screen
  name="add-plan-screen"
  options={{
    href: null,
    tabBarStyle: { display: "none" }, // ✅ HIDE TAB BAR ONLY HERE
  }}
/> 
<Tabs.Screen
  name="mail-draft"
  options={{
    href: null,
    tabBarStyle: { display: "none" }, // ✅ HIDE TAB BAR ONLY HERE
  }}
/> 
         
     
         <Tabs.Screen name="upcoming-meetings" options={{ href: null }} />
          <Tabs.Screen name="meeting-recording" options={{ href: null }} />
      <Tabs.Screen name="EmailDetails" options={{ href: null }} />
      <Tabs.Screen name="customerDetail" options={{ href: null }} />
      
      <Tabs.Screen name="meeting-transcription-status" options={{ href: null }} />
      <Tabs.Screen name="badges" options={{ href: null }} />
      <Tabs.Screen name="post-sales-entry-screen" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: Platform.OS === "ios" ? 28 : 16,

    height: 88, // ✅ FIX: more vertical space
    backgroundColor: "#ffffff",
    borderRadius: 44,

    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",

    paddingHorizontal: 12,
    paddingLeft: 24,
    paddingRight: 24,
   
    shadowColor: "#000",
    shadowOpacity: 0.14,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 16,
    elevation: 12,
  },

  tabItem: {
    width: 80,
            // ✅ stable width
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 0,
   
    paddingRight: 20,

  },

  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,

    backgroundColor: "#9ca3af", // gray-400
    alignItems: "center",
    justifyContent: "center",
  },

  iconContainerActive: {
    backgroundColor: "#1d4ed8",
    // blue-700
  },

  label: {
    marginTop: 0,           // ✅ spacing from icon
    fontSize: 8,
    fontWeight: "500",
    color: "#6b7280",       // gray-500
    textAlign: "center",
  },

  labelActive: {
    color: "#1d4ed8",
    fontWeight: "700",
  },
});
