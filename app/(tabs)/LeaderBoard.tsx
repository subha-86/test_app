// LeaderBoard.tsx
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Image,
    ImageBackground,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    View
} from "react-native";
import { useAuthApi } from "../hooks/authApi"; // adjust path if needed
const BG = require("../../assets/images/background.png");

type ApiRow = { salesperson: string | null; count: number };
type ApiResp = {
  session_id?: string;
  data?: {
    position?: number;
    count?: number;
    leaderboard?: ApiRow[];
  };
  success?: boolean;
  error_message?: string | null;
};

const medalColors = ["#091783ff", "#24297eff", "#324377ff"];

// Reusable Component for List Items (rank >=4)
const LeaderboardListItem: React.FC<{
  rank: number;
  name: string;
  points: number;
  imageUri: string;
}> = ({ rank, name, points, imageUri }) => {
  return (
    <View style={styles.listItemContainer}>
      <LinearGradient
        colors={[ '#262899ff','#2a3a82ff']}
        start={[0, 0]}
        end={[1, 0]}
        style={styles.rankGradient}
      >
        <Text style={styles.rankNumber}>{rank < 10 ? `0${rank}` : rank}</Text>
      </LinearGradient>

      <Image source={{ uri: imageUri }} style={styles.listItemImage} />

      <View style={styles.listItemDetails}>
        <Text style={styles.listItemName} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.listItemPoints}>{points.toLocaleString()} pts</Text>
      </View>

      <Text style={styles.listItemIndicator}>▲</Text>
    </View>
  );
};

// Podium card for top 3
const TopThreePodium: React.FC<{
  rank: number;
  name: string;
  points: number;
  imageUri: string;
  medalColor: string;
}> = ({ rank, name, points, imageUri, medalColor }) => {
  let height = 120;
  let zIndex = 1;
  let marginTop = 40;
  let width = 100;

  if (rank === 1) {
    height = 160;
    zIndex = 3;
    marginTop = 0;
    width = 120;
  } else if (rank === 2) {
    height = 130;
    zIndex = 2;
    marginTop = 30;
    width = 100;
  } else {
    height = 120;
    zIndex = 1;
    marginTop = 40;
    width = 100;
  }

  return (
    <View style={{ ...styles.podiumItemContainer, zIndex, marginTop, width }}>
      <View style={styles.pointsBubble}>
        <Text style={{ ...styles.podiumPointsIcon, color: medalColor }}>●</Text>
        <Text style={styles.podiumPoints}>{points.toLocaleString()}</Text>
        {rank === 1 && <Text style={styles.podiumPointsIcon}>🏆</Text>}
      </View>

      <View style={{ ...styles.podiumCard, height, backgroundColor: medalColor }}>
        <Image source={{ uri: imageUri }} style={styles.podiumImage} />
        <Text style={styles.podiumRank}>{rank}</Text>
        <Text style={styles.podiumName} numberOfLines={1}>
          {name}
        </Text>
      </View>
    </View>
  );
};

const LeaderBoard: React.FC = () => {
  const { get, isLoaded } = useAuthApi();
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<ApiRow[]>([]);
  const [position, setPosition] = useState<number | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<"Today" | "This week" | "All time">("Today");

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        // wait a short while for auth to be ready (if needed)
        const start = Date.now();
        while (!isLoaded && Date.now() - start < 3000) {
          await new Promise((r) => setTimeout(r, 100));
        }

        const resp: ApiResp = await get("crm_data/leaderboard/");
        if (!mounted) return;

        if (!resp?.success) {
          setError(resp?.error_message ?? "Failed to load leaderboard");
          setRows([]);
          return;
        }

        const list = Array.isArray(resp?.data?.leaderboard) ? resp!.data!.leaderboard! : [];
        // sort descending by count (safety)
        list.sort((a, b) => (b.count ?? 0) - (a.count ?? 0));

        setRows(list);
        setPosition(resp?.data?.position ??  null);
        setCount(resp?.data?.count ??  null);
      } catch (e: any) {
        console.warn("Leaderboard fetch failed:", e);
        setError(e?.message || "Failed to load leaderboard");
      } finally {
        if (mounted) setLoading(false);
      }
    };

    load();
    return () => {
      mounted = false;
    };
  }, [get, isLoaded]);

  // Derive podium and remaining list
  const { topThree, rest } = useMemo(() => {
    const t = rows.slice(0, 3).map((r, i) => ({
      rank: i + 1,
      name: r.salesperson ?? "Unknown",
      points: r.count ?? 0,
      imageUri: `https://i.pravatar.cc/150?img=${(i % 70) + 1}`,
      medalColor: medalColors[i] ?? "#ddd",
    }));
    const remaining = rows.slice(3).map((r, i) => ({
      rank: i + 4, // offset since we removed top3
      name: r.salesperson ?? "Unknown",
      points: r.count ?? 0,
      imageUri: `https://i.pravatar.cc/150?img=${((i + 3) % 70) + 1}`,
    }));
    return { topThree: t, rest: remaining };
  }, [rows]);

  return (
    <ImageBackground source={BG} style={{ flex: 1 }} resizeMode="cover">
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>LeaderBoard</Text>
        {count !== null && position !== null && (
          <Text style={{ color: "#060505ff", marginTop: 4 }}>
            Your position: {position} / {count}
          </Text>
        )}
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Tabs */}
        {/* <View style={styles.tabContainer}>
          {(["Today", "This week", "All time"] as const).map((t) => (
            <TouchableOpacity
              key={t}
              style={[styles.tabButton, activeTab === t && styles.activeTabButton]}
              onPress={() => setActiveTab(t)}
            >
              <Text style={[styles.tabText, activeTab === t && styles.activeTabText]}>{t}</Text>
            </TouchableOpacity>
          ))}
        </View> */}

        {loading ? (
          <View style={{ paddingVertical: 40 }}>
            <ActivityIndicator size="large" />
          </View>
        ) : error ? (
          <View style={{ paddingVertical: 40, alignItems: "center" }}>
            <Text style={{ color: "red" }}>{error}</Text>
          </View>
        ) : (
          <>
            {/* Podium */}
            <View style={styles.podiumSection}>
              {/* render 2,1,3 ordering to center #1 */}
              {topThree.find((p) => p.rank === 2) && <TopThreePodium {...topThree.find((p) => p.rank === 2)!} />}
              {topThree.find((p) => p.rank === 1) && <TopThreePodium {...topThree.find((p) => p.rank === 1)!} />}
              {topThree.find((p) => p.rank === 3) && <TopThreePodium {...topThree.find((p) => p.rank === 3)!} />}
            </View>

            {/* Yellow list block */}
            <View style={styles.listSection}>
              {rest.length === 0 ? (
                <View style={{ paddingVertical: 20, alignItems: "center" }}>
                  <Text>No additional leaderboard entries.</Text>
                </View>
              ) : (
                rest.map((r) => (
                  <LeaderboardListItem
                    key={`${r.rank}-${r.name}`}
                    rank={r.rank}
                    name={r.name}
                    points={r.points}
                    imageUri={r.imageUri}
                  />
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView></ImageBackground>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  header: {
    paddingVertical: 15,
    alignItems: 'center',
    backgroundColor: '#6cbbfcff',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#040303ff',
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: "transparent",
    paddingBottom: 120,
  },
  tabContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginHorizontal: 30,
    padding: 5,
    borderRadius: 25,
    backgroundColor: '#f0f0f0',
    marginTop: 20,
    marginBottom: 20,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 20,
  },
  activeTabButton: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#000',
    borderStyle: 'dotted',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  tabText: {
    fontSize: 14,
    color: '#999',
    fontWeight: '600',
  },
  activeTabText: {
    color: '#000',
    borderBottomWidth: 1,
    borderBottomColor: '#000',
    borderStyle: 'dotted',
  },

  podiumSection: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-end',
    height: 250,
    paddingHorizontal: 20,
    marginTop: -30,
    paddingTop: 30,
  },
  podiumItemContainer: {
    alignItems: 'center',
  },
  pointsBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 5,
  },
  podiumPointsIcon: {
    fontSize: 10,
    marginHorizontal: 2,
  },
  podiumPoints: {
    fontWeight: 'bold',
    fontSize: 14,
    color: '#333',
  },
  podiumCard: {
    borderRadius: 15,
    padding: 10,
    alignItems: 'center',
    justifyContent: 'flex-end',
    width: '100%',
  },
  podiumImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 3,
    borderColor: '#fff',
    position: 'absolute',
    top: -30,
  },
  podiumRank: {
    fontSize: 40,
    fontWeight: 'bold',
    color: '#fff',
  },
  podiumName: {
    fontSize: 14,
    color: '#fff',
    marginBottom: 5,
    fontWeight: '600',
  },

  listSection: {
    backgroundColor: '#0d0d29ff',
    marginHorizontal: 15,
    marginTop: -20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
    paddingTop: 30,
    paddingHorizontal: 10,
    paddingBottom: 20,
  },
  listItemContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 5,
    backgroundColor: '#fff',
    marginBottom: 8,
    borderRadius: 10,
  },
  rankGradient: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  rankNumber: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#ece7e7ff',
  },
  listItemImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 15,
  },
  listItemDetails: {
    flex: 1,
  },
  listItemName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  listItemPoints: {
    fontSize: 12,
    color: '#888',
  },
  listItemIndicator: {
    fontSize: 18,
    color: '#111a60ff',
  },
});

export default LeaderBoard;
