// app/components/SuggestionsCarousel.tsx
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { useAuthApi } from "../hooks/authApi"; // adjust path if your hook location differs

const BLUE = "#0D47A1";

type Suggestion = {
  title: string;
  description: string;
  priority?: string;
  customer?: string;
  customer_id?: string;
  calldate?: string;
  plan_mode?: string;
};

export default function SuggestionsCarousel() {
  const window = useWindowDimensions();
  const scrollRef = useRef<ScrollView | null>(null);

  const [index, setIndex] = useState(0);
  const [cardInnerWidth, setCardInnerWidth] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [error, setError] = useState<string | null>(null);

  const { get: authGet } = useAuthApi();

  // card side padding used in styles.card (paddingHorizontal: 14)
  const CARD_HORIZONTAL_PADDING = 14;
  // internal slide inner padding (visual)
  const SLIDE_INNER_PADDING = 14;
  // space between slides (we'll rely on snap by exact width so keep this minimal)
  const SLIDE_GAP = 0;

  // measure card inner width
  function onCardLayout(e: LayoutChangeEvent) {
    const w = e.nativeEvent.layout.width;
    // we keep the full inner width (available for slides)
    setCardInnerWidth(w);
  }

  // derived slide width fallback to window - paddings
  // subtract card paddings so slide fits exactly
  const slideWidth = (() => {
    if (cardInnerWidth && cardInnerWidth > 0) {
      // reserve a tiny gap for visual breathing
      return Math.max(220, Math.floor(cardInnerWidth - (CARD_HORIZONTAL_PADDING * 2)));
    }
    // fallback: window width minus outer margins (approx)
    return Math.max(220, Math.floor(Math.min(520, window.width - 36)));
  })();

  // fetch suggestions from API once
  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const resp = await authGet<{ data?: { suggestions?: Suggestion[] } }>("suggestions/");
        if (!mounted) return;
        const arr = resp?.data?.suggestions;
        if (Array.isArray(arr) && arr.length > 0) {
          setSuggestions(arr);
        } else {
          setSuggestions([]);
        }
      } catch (err: any) {
        console.warn("Failed to load suggestions:", err);
        setError("Could not load suggestions");
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, [authGet]);

  // scroll handler to update index
  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const x = e.nativeEvent.contentOffset.x;
    const newIndex = Math.round(x / (slideWidth + SLIDE_GAP));
    if (newIndex !== index) setIndex(newIndex);
  }

  function goTo(i: number) {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTo({ x: i * (slideWidth + SLIDE_GAP), animated: true });
    setIndex(i);
  }

  // helper when user taps a suggestion (for now we just alert — wire to actual flows as needed)
  function handleTakeAction(s: Suggestion) {
    Alert.alert(
      s.title,
      `${s.description}\n\nPlan mode: ${s.plan_mode ?? "—"}\nCall date: ${s.calldate ?? "—"}`,
      [{ text: "Close" }]
    );
  }

  // Loading / error / empty states
  if (loading) {
    return (
      <View style={[styles.card, { alignItems: "center", justifyContent: "center", height: 140 }]} onLayout={onCardLayout}>
        <ActivityIndicator size="small" color={BLUE} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.card} onLayout={onCardLayout}>
        <View style={styles.suggHeader}>
          <View style={styles.headerLeft}>
            <View style={styles.iconWrap}>
              <Image source={require("../../assets/images/Fire blue.png")} style={styles.icon} resizeMode="contain" />
            </View>
            <Text style={styles.cardTitle}>Suggestions</Text>
          </View>
          <TouchableOpacity style={styles.generateBtn}>
            <Text style={styles.generateTxt}>⚡ Retry</Text>
          </TouchableOpacity>
        </View>

        <View style={{ paddingVertical: 14 }}>
          <Text style={{ color: "#8aa0b8" }}>{error}</Text>
        </View>
      </View>
    );
  }

  if (!suggestions.length) {
    return (
      <View style={styles.card} onLayout={onCardLayout}>
        <View style={styles.suggHeader}>
          <View style={styles.headerLeft}>
            <View style={styles.iconWrap}>
              <Image source={require("../../assets/images/Fire blue.png")} style={styles.icon} resizeMode="contain" />
            </View>
            <Text style={styles.cardTitle}>Suggestions</Text>
          </View>
          <TouchableOpacity style={styles.generateBtn}>
            <Text style={styles.generateTxt}>⚡ Generate</Text>
          </TouchableOpacity>
        </View>

        <View style={{ paddingVertical: 14 }}>
          <Text style={{ color: "#8aa0b8" }}>No suggestions available right now.</Text>
        </View>
      </View>
    );
  }

  // center padding so first/last card align nicely
  const sidePadding = cardInnerWidth ? Math.max(8, (cardInnerWidth - slideWidth) / 2) : 18;

  return (
    <View style={styles.card} onLayout={onCardLayout}>
      {/* Header */}
      <View style={styles.suggHeader}>
        <View style={styles.headerLeft}>
          <View style={styles.iconWrap}>
            <Image source={require("../../assets/images/Fire blue.png")} style={styles.icon} resizeMode="contain" />
          </View>
          <Text style={styles.cardTitle}>Suggestions</Text>
        </View>

        <TouchableOpacity
          style={styles.generateBtn}
          activeOpacity={0.88}
          onPress={async () => {
            // manual refresh
            setLoading(true);
            setError(null);
            try {
              const resp = await authGet<{ data?: { suggestions?: Suggestion[] } }>("suggestions/");
              const arr = resp?.data?.suggestions ?? [];
              setSuggestions(arr);
            } catch (err) {
              setError("Could not refresh");
            } finally {
              setLoading(false);
            }
          }}
        >
          <Text style={styles.generateTxt}>⚡ Refresh</Text>
        </TouchableOpacity>
      </View>

      {/* Carousel */}
      <View style={{ marginTop: 12 }}>
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled={false}
          snapToInterval={slideWidth + SLIDE_GAP}
          decelerationRate="fast"
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentContainerStyle={{ paddingHorizontal: sidePadding, paddingRight: sidePadding + 6 }}
          // Important: disable bounce on iOS if you want strict snap behavior:
          bounces={false}
        >
          {suggestions.map((s, i) => (
            <TouchableOpacity
              key={s.customer_id ? `${s.customer_id}-${i}` : String(i)}
              activeOpacity={0.88}
              onPress={() => handleTakeAction(s)}
              style={[styles.slide, { width: slideWidth, marginRight: SLIDE_GAP }]}
            >
              {/* inner padded wrapper so slide width is exact but content has comfortable padding */}
              <View style={{ paddingHorizontal: SLIDE_INNER_PADDING, paddingVertical: 8 }}>
                <Text style={styles.suggText} numberOfLines={3}>
                  {s.title}
                </Text>

                <View style={styles.divider} />

                <View style={styles.promptRow}>
                  <Text style={styles.promptText} numberOfLines={2}>
                    {s.description}
                  </Text>

                  <View style={styles.yesNoRow}>
                    <Pressable
                      style={[styles.smallPill, styles.smallPillYes]}
                      onPress={() => Alert.alert("Action", `Plan: ${s.plan_mode ?? "—"}`)}
                    >
                      <Text style={[styles.smallPillText, styles.smallPillTextYes]}>Plan</Text>
                    </Pressable>

                    <Pressable
                      style={[styles.smallPill, styles.smallPillNo]}
                      onPress={() => Alert.alert("Skip", `Skipped suggestion for ${s.customer ?? "customer"}`)}
                    >
                      <Text style={[styles.smallPillText, styles.smallPillTextNo]}>Skip</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* pagination dots */}
        <View style={styles.dotsRow}>
          {suggestions.map((_, i) => (
            <TouchableOpacity key={i} onPress={() => goTo(i)} activeOpacity={0.8} style={styles.dotPressArea}>
              <View style={[styles.dot, i === index ? styles.dotActive : null]} />
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#f6fbff",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginBottom: 14,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },

  suggHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerLeft: { flexDirection: "row", alignItems: "center" },

  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#e8f6ff",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
    borderWidth: 1,
    borderColor: "rgba(13,71,161,0.08)",
  },
  icon: { width: 24, height: 24 },

  cardTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#15314a",
  },

  generateBtn: {
    backgroundColor: BLUE,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  generateTxt: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 13,
  },

  /* slides */
  slide: {
    backgroundColor: "transparent",
    paddingVertical: 6,
  },

  suggText: {
    color: "#263543",
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
    flexShrink: 1,
  },

  divider: {
    height: 1,
    backgroundColor: "#e6edf6",
    marginTop: 12,
    marginBottom: 12,
  },

  promptRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  promptText: {
    color: "#8aa0b8",
    fontSize: 13,
    flex: 1,
    marginRight: 8,
    flexShrink: 1,
  },

  yesNoRow: {
    flexDirection: "row",
    alignItems: "center",
    marginLeft: 8,
  },

  smallPill: {
    minWidth: 48,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    marginLeft: 8,
  },
  smallPillYes: {
    backgroundColor: BLUE,
  },
  smallPillNo: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e6eef6",
  },
  smallPillText: {
    fontSize: 13,
    fontWeight: "700",
  },
  smallPillTextYes: {
    color: "#fff",
  },
  smallPillTextNo: {
    color: BLUE,
  },

  /* dots */
  dotsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
  },
  dotPressArea: {
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 8,
    backgroundColor: BLUE,
    opacity: 0.25,
  },
  dotActive: {
    opacity: 1,
  },
});
