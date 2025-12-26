// app/(tabs)/customer.tsx
import { useRouter } from "expo-router";
import React, { JSX, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Image,
  ImageBackground,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuthApi } from "../hooks/authApi";

const BACKGROUND = require("../../assets/images/background.png");

const W = Dimensions.get("window").width;

type CustomerItem = {
  id?: number;
  name: string;
  entry?: number;
  prizes?: number;
  diamonds?: number;
  phone?: string;
  email?: string;
  interaction_count?: number;
};

export default function Customer(): JSX.Element {
  const router = useRouter();
  const { get, isLoaded } = useAuthApi();

  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // search / filter
  const [query, setQuery] = useState<string>("");

  // sort mode: 'interactions' or 'alphabetical'
  const [sortBy, setSortBy] = useState<"interactions" | "alphabetical">("interactions");

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        // wait for auth to be ready (if your hook needs that)
        // if your hook already handles waiting, this is harmless
        if (!isLoaded) {
          // small wait loop until isLoaded - avoid infinite loop
          const start = Date.now();
          while (!isLoaded && Date.now() - start < 5000) {
            // eslint-disable-next-line no-await-in-loop
            await new Promise((r) => setTimeout(r, 100));
          }
        }

        const resp = await get("crm_data/customers/");
        if (!mounted) return;
        if (resp?.success && resp?.data) {
          // data.customers_interacted expected
          const arr = Array.isArray(resp.data.customers_interacted)
            ? resp.data.customers_interacted
            : Array.isArray(resp.data?.customers)
            ? resp.data.customers
            : [];

          // map to CustomerItem shape, ensure name + interaction_count
          const mapped: CustomerItem[] = arr.map((it: any, idx: number) => ({
            id: idx + 1,
            name: (it.cust_name ?? it.name ?? "").toString(),
            interaction_count: typeof it.interaction_count === "number" ? it.interaction_count : Number(it.interaction_count) || 0,
            // keep placeholders for other UI badges
            entry: 1,
            prizes: Math.max(0, Math.floor((it.interaction_count ?? 0) / 3)),
            diamonds: Math.max(0, Math.floor((it.interaction_count ?? 0) / 2)),
          }));

          setCustomers(mapped);
        } else {
          setCustomers([]);
          setError(resp?.error_message ?? "No customer data returned.");
        }
      } catch (e: any) {
        console.warn("Failed to load customers:", e);
        setError(e?.message || "Failed to load customers");
      } finally {
        if (mounted) setLoading(false);
      }
    };

    load();
    return () => {
      mounted = false;
    };
  }, [get, isLoaded]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = customers.slice();
    if (q.length) {
      list = list.filter((c) => c.name.toLowerCase().includes(q));
    }
    if (sortBy === "interactions") {
      list.sort((a, b) => (b.interaction_count ?? 0) - (a.interaction_count ?? 0));
    } else {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [customers, query, sortBy]);

  const onPressCustomer = (c: CustomerItem) => {
    router.push({
      pathname: "/customerDetail",
      params: {
        name: c.name,
        interactions: String(c.interaction_count ?? 0),
      },
    });
  };

 return (
  <ImageBackground
    source={BACKGROUND}
    style={{ flex: 1 }}
    resizeMode="cover"
  >
    <SafeAreaView style={[styles.safe, { backgroundColor: "transparent" }]}>
      
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() =>
          setSortBy((s) =>
            s === "interactions" ? "alphabetical" : "interactions"
          )
        }
      >
        <Text style={styles.headerTitle}>Customer Details</Text>
        <Text style={styles.headerSub}>
          {sortBy === "interactions"
            ? "Sorted by interactions"
            : "Sorted A→Z"}
        </Text>
      </TouchableOpacity>

      <View style={styles.container}>
        {/* search */}
        <View style={styles.searchRow}>
          <TextInput
            placeholder="Search customers..."
            placeholderTextColor="#9aa8c6"
            value={query}
            onChangeText={setQuery}
            style={styles.searchInput}
            returnKeyType="search"
          />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 80 }}
        >
          {loading ? (
            <View style={styles.centered}>
              <ActivityIndicator size="large" color="#0B3B7A" />
            </View>
          ) : error ? (
            <View style={styles.centered}>
              <Text style={{ color: "#a00" }}>{error}</Text>
            </View>
          ) : filtered.length === 0 ? (
            <View style={styles.centered}>
              <Text style={{ color: "#5b6b80" }}>
                No customers found.
              </Text>
            </View>
          ) : (
            filtered.map((c, index) => (
              <TouchableOpacity
                key={`${c.name}-${index}`}
                activeOpacity={0.88}
                onPress={() => onPressCustomer(c)}
              >
                <View style={styles.card}>
                  <View style={styles.leftIconWrap}>
                    
                    <Image
                      source={{
                        uri: `https://i.pravatar.cc/150?img=${
                          (index % 70) + 1
                        }`,
                      }}
                      style={styles.avatar}
                    />
                  </View>

                  <View style={styles.textContainer}>
                    <Text
                      style={styles.customerName}
                      numberOfLines={1}
                    >
                      {c.name}
                    </Text>

                    <View style={styles.infoRow}>
                      <View style={styles.infoGroup}>
                        <Text style={styles.entryLabel}>
                          Interactions
                        </Text>
                        <View style={styles.circle}>
                          <Text style={styles.circleText}>
                            {c.interaction_count ?? 0}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.infoGroup}>
                        <Text style={styles.entryLabel}>Prizes</Text>
                        <Text style={styles.entryValue}>
                          🪙 {c.prizes ?? 0}
                        </Text>
                      </View>

                      <View style={styles.infoGroup}>
                        <Image
                          source={require("../../assets/images/diamond.png")}
                          style={styles.smallIcon}
                        />
                        <Text style={styles.entryValue}>
                          {c.diamonds ?? 0}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  </ImageBackground>
);

}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "transparent" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    paddingTop: 20,
  },
  logo: {
    position: "absolute",
    left: 18,
    width: 34,
    height: 34,
    tintColor: "#fff",
  },
  headerTitle: { color: "#0f0e0eff", fontWeight: "800", fontSize: 25, textAlign: "center", paddingTop: 25},
  headerSub: { color: "#090808ff", fontSize: 11, textAlign: "center", marginTop: 2 },

  container: {
    flex: 1,
    backgroundColor: "transparent",
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingTop: 14,
    paddingHorizontal: 14,
  },

  searchRow: {
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f3f8ff",
    paddingHorizontal: 10,
    borderRadius: 10,
    height: 44,
  },
  searchInput: { flex: 1, color: "#15314a" },

  card: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.3,
    borderColor: "#e1e9ff",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    position: "relative",
    backgroundColor: "#fff",
  },

  leftIconWrap: {
    width: 70,
    height: 60,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  crown: {
    width: 54,
    height: 38,
    resizeMode: "contain",
  },
  avatar: {
    position: "absolute",
    left: 10,
    top: 4,
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: "#fff",
  },

  textContainer: { flex: 1 },
  customerName: { color: "#0B3B7A", fontWeight: "800", fontSize: 15 },

  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 6,
  },

  infoGroup: {
    flexDirection: "row",
    alignItems: "center",
    marginRight: 14,
  },
  entryLabel: { color: "#7b8b97", fontSize: 12, marginRight: 6 },
  entryValue: {
    color: "#6a48ff",
    fontWeight: "700",
    fontSize: 13,
    marginLeft: 2,
  },

  circle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#ffde59",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 2,
  },
  circleText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#000",
  },

  smallIcon: { width: 16, height: 16, marginHorizontal: 4 },

  centered: {
    paddingVertical: 36,
    alignItems: "center",
    justifyContent: "center",
  },
});
