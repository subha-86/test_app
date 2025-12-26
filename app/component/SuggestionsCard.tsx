// app/components/SuggestionsCarousel.tsx
import { useRouter } from "expo-router"; // navigation
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View
} from "react-native";
import { useAuthApi } from "../hooks/authApi"; // adjust path if your hook location differs

const BLUE = "#0D47A1";

// Plan mode mapping (same labels as add-plan-screen)
const PLAN_MODE_LABELS = {
  1: "Online",
  2: "Direct Meet",
  3: "Phone",
  4: "Business Courtesy",
  5: "Business Entertainment",
} as const;
type PlanModeLabel = (typeof PLAN_MODE_LABELS)[keyof typeof PLAN_MODE_LABELS];

type Suggestion = {
  id?: string;
  ai_generated?: boolean;
  calldate?: string; // dd-MM-YYYY expected
  customer?: string;
  customer_id?: string;
  description?: string;
  plan_mode?: string | number;
  priority?: string;
  title?: string;
};

export default function SuggestionsCarousel() {
  const window = useWindowDimensions();
  const scrollRef = useRef<ScrollView | null>(null);
  const router = useRouter();

  const [index, setIndex] = useState(0);
  const [cardInnerWidth, setCardInnerWidth] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [apiMessage, setApiMessage] = useState<string | null>(null);

  // For per-suggestion network operations (skip)
  const [skippingId, setSkippingId] = useState<string | null>(null);

  const { get: authGet, post, patch } = useAuthApi();

  // layout constants
  const CARD_HORIZONTAL_PADDING = 14;
  const SLIDE_INNER_PADDING = 14;
  const SLIDE_GAP = 12; // increased gap to prevent visual overlap

  function onCardLayout(e: LayoutChangeEvent) {
    const w = e.nativeEvent.layout.width;
    setCardInnerWidth(w);
  }

  // compute slide width so it fits the card neatly
  const slideWidth = (() => {
    if (cardInnerWidth && cardInnerWidth > 0) {
      // subtract outer horizontal padding from card so slides fit exactly
      return Math.max(220, Math.floor(cardInnerWidth - CARD_HORIZONTAL_PADDING * 2));
    }
    return Math.max(220, Math.floor(Math.min(520, window.width - 36)));
  })();

  // If slide is narrow, stack details vertically instead of trying to align in one row
  const isNarrow = slideWidth < 320;

  // fetch suggestions
  const fetchSuggestions = async (opts?: { showLoading?: boolean }) => {
    if (opts?.showLoading ?? true) setLoading(true);
    setError(null);
    setApiMessage(null);
    try {
      const resp = await authGet<any>("suggestions/");
      const topMessage = resp?.message ?? resp?.data?.message ?? null;
      const topSuggestions = resp?.suggestions ?? resp?.data?.suggestions ?? null;

      if (topMessage) setApiMessage(String(topMessage));
      else setApiMessage(null);

      if (Array.isArray(topSuggestions) && topSuggestions.length > 0) {
        setSuggestions(
          topSuggestions.map((s: any) => ({
            id: s.id ?? s._id ?? undefined,
            ai_generated: s.ai_generated,
            calldate: s.calldate,
            customer: s.customer,
            customer_id: s.customer_id,
            description: s.description,
            plan_mode: s.plan_mode,
            priority: s.priority,
            title: s.title,
          }))
        );
      } else {
        setSuggestions([]);
      }
    } catch (err: any) {
      console.warn("Failed to load suggestions:", err);
      setError("Could not load suggestions");
    } finally {
      if (opts?.showLoading ?? true) setLoading(false);
    }
  };

  // initial load
  useEffect(() => {
    fetchSuggestions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authGet]);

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

  function handleTakeAction(s: Suggestion) {
    Alert.alert(
      s.title ?? "Suggestion",
      `${s.description ?? ""}\n\nCustomer: ${s.customer ?? "—"}\nPlan mode: ${s.plan_mode ?? "—"}\nCall date: ${
        s.calldate ?? "—"
      }`,
      [{ text: "Close" }]
    );
  }

  // helper: convert incoming plan_mode (could be numeric or string) into the label expected by add-plan-screen
  function convertPlanModeToLabel(pm?: string | number | null | undefined): string {
    if (!pm && pm !== 0) return "";
    const num = typeof pm === "number" ? pm : Number(pm);
    if (!Number.isNaN(num) && PLAN_MODE_LABELS[num as keyof typeof PLAN_MODE_LABELS]) {
      return PLAN_MODE_LABELS[num as keyof typeof PLAN_MODE_LABELS];
    }
    const s = String(pm);
    const labels = Object.values(PLAN_MODE_LABELS) as string[];
    const found = labels.find((lbl) => lbl.toLowerCase() === s.toLowerCase());
    if (found) return found;
    return s;
  }

  // navigate to add-plan screen passing customer, date, plan_mode (label), suggestion_id and ai_generated=true
  function handlePlanNavigate(s: Suggestion) {
    const customer = s.customer ?? "";
    const date = s.calldate ?? "";
    const planLabel = convertPlanModeToLabel(s.plan_mode);
    const suggestionId = s.id ?? "";
    // always mark ai_generated=true when coming from suggestions
    const aiGenerated = "true";

    const qs = [
      `customer=${encodeURIComponent(customer)}`,
      `date=${encodeURIComponent(date)}`,
      `plan_mode=${encodeURIComponent(planLabel)}`,
      `suggestion_id=${encodeURIComponent(suggestionId)}`,
      `ai_generated=${encodeURIComponent(aiGenerated)}`,
    ].join("&");

    router.replace(`/(tabs)/add-plan-screen?${qs}`);
  }

  // skip flow...
  async function onSkipPress(s: Suggestion) {
    if (!s.id) {
      Alert.alert("Skip Error", "Missing suggestion id.");
      return;
    }

    Alert.alert(
      "Skip suggestion",
      `Choose how long to skip "${s.title ?? s.customer ?? "this suggestion"}".`,
      [
        {
          text: "Skip 7 days",
          onPress: () => runSkipMutation(s.id!, 7),
        },
        {
          text: "Skip 14 days",
          onPress: () => runSkipMutation(s.id!, 14),
        },
        {
          text: "Cancel",
          style: "cancel",
        },
      ],
      { cancelable: true }
    );
  }

  async function runSkipMutation(suggestion_id: string, days: number) {
    const computeSkipDate = (daysNum: number) => {
      const dt = new Date();
      dt.setDate(dt.getDate() + daysNum);
      const dd = String(dt.getDate()).padStart(2, "0");
      const mm = String(dt.getMonth() + 1).padStart(2, "0");
      const yyyy = dt.getFullYear();
      return `${dd}-${mm}-${yyyy}`;
    };

    const skip_to_date = computeSkipDate(days);
    setSkippingId(suggestion_id);

    try {
      const path = `suggestions/skip?suggestion_id=${encodeURIComponent(
        suggestion_id
      )}&skip_to_date=${encodeURIComponent(skip_to_date)}&skip_days=${encodeURIComponent(String(days))}`;

      const resp = await patch(path, undefined as unknown as any);

      if (resp?.success) {
        setSuggestions((prev) =>
          prev.map((it) => {
            if (it.id === suggestion_id) {
              return {
                ...it,
                calldate: skip_to_date,
              };
            }
            return it;
          })
        );

        const serverMessage = resp?.data?.message ?? `Skipped to ${skip_to_date}`;
        setApiMessage(serverMessage);

        try {
          await fetchSuggestions({ showLoading: false });
        } catch (refreshErr) {
          console.warn("Failed to refresh after skip:", refreshErr);
        }
      } else {
        console.warn("Skip API returned failure:", resp);
        Alert.alert("Skip failed", resp?.error_message ?? "Server returned failure.");
      }
    } catch (err: any) {
      console.error("Skip request failed:", err);
      Alert.alert("Skip failed", err?.message ?? "Network or server error.");
    } finally {
      setSkippingId(null);
    }
  }

  // Loading / error / empty UI (kept as you had)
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
            
            <View style={styles.titleContainer}>
              <Text style={styles.cardTitle} numberOfLines={1} ellipsizeMode="tail">
                Suggestions
              </Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.generateBtn}
            onPress={async () => {
              setLoading(true);
              setError(null);
              try {
                await fetchSuggestions();
              } catch (err) {
                setError("Could not refresh");
              } finally {
                setLoading(false);
              }
            }}
          >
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
            
            <View style={styles.titleContainer}>
              <Text style={styles.cardTitle} numberOfLines={1} ellipsizeMode="tail">
                Suggestions
              </Text>
              {apiMessage ? (
                <Text style={styles.apiMsg} numberOfLines={2} ellipsizeMode="tail">
                  {apiMessage}
                </Text>
              ) : null}
            </View>
          </View>
          <TouchableOpacity
            style={styles.generateBtn}
            onPress={async () => {
              setLoading(true);
              setError(null);
              try {
                await fetchSuggestions();
              } catch (err) {
                setError("Could not generate");
              } finally {
                setLoading(false);
              }
            }}
          >
            <Text style={styles.generateTxt}>⚡ Generate</Text>
          </TouchableOpacity>
        </View>

        {apiMessage ? (
          <View style={{ paddingTop: 8 }}>
            <Text style={{ color: "#8aa0b8" }}>{apiMessage}</Text>
          </View>
        ) : (
          <View style={{ paddingVertical: 14 }}>
            <Text style={{ color: "#8aa0b8" }}>No suggestions available right now.</Text>
          </View>
        )}
      </View>
    );
  }

  const sidePadding = cardInnerWidth ? Math.max(8, (cardInnerWidth - slideWidth) / 2) : 18;

  return (
    <View style={styles.card} onLayout={onCardLayout}>
      <View style={styles.suggHeader}>
        <View style={styles.headerLeft}>
          

          <View style={styles.titleContainer}>
            <Text style={styles.cardTitle} numberOfLines={1} ellipsizeMode="tail">
              Suggestions
            </Text>
            {apiMessage ? (
              <Text style={styles.apiMsg} numberOfLines={2} ellipsizeMode="tail">
                {apiMessage}
              </Text>
            ) : null}
          </View>
        </View>

        <TouchableOpacity
          style={styles.generateBtn}
          activeOpacity={0.88}
          onPress={async () => {
            setLoading(true);
            setError(null);
            try {
              await fetchSuggestions();
            } catch (err) {
              setError("Could not refresh");
            } finally {
              setLoading(false);
            }
          }}
        >
          <Text style={styles.generateTxt}>Refresh</Text>
        </TouchableOpacity>
      </View>

      <View style={{ marginTop: 12 }}>
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled={false}
          snapToInterval={slideWidth + SLIDE_GAP}
          snapToAlignment="start"
          decelerationRate="fast"
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentContainerStyle={{ paddingHorizontal: sidePadding, paddingRight: sidePadding + 24 }}
          bounces={false}
        >
          {suggestions.map((s, i) => {
            const isThisSkipping = skippingId === s.id;
            return (
              <TouchableOpacity
                key={s.id ?? `${s.customer_id ?? "c"}-${i}`}
                activeOpacity={0.88}
                onPress={() => handleTakeAction(s)}
                style={[styles.slide, { width: slideWidth, marginRight: SLIDE_GAP }]}
              >
                <View style={{ paddingHorizontal: SLIDE_INNER_PADDING, paddingVertical: 8 }}>
                  <Text style={styles.suggText} numberOfLines={3}>
                    {s.title ?? s.customer ?? "Untitled suggestion"}
                  </Text>

                  <View style={styles.divider} />

                  <View style={{ marginBottom: 8 }}>
                    <Text style={styles.promptText} numberOfLines={isNarrow ? 3 : 2}>
                      {s.description ?? "No description available."}
                    </Text>
                  </View>

                  {/* details row - stack vertically on narrow slides to prevent overlap */}
                  <View style={[styles.promptRow, isNarrow ? { flexDirection: "column", alignItems: "flex-start" } : {}]}>
                    <View style={{ marginBottom: isNarrow ? 8 : 0, flex: 1 }}>
                      <Text style={{ fontSize: 12, color: "#7b8fa3", flexWrap: "wrap" }}>
                        {s.customer ? `Customer: ${s.customer}` : ""}
                      </Text>
                      <Text style={{ fontSize: 12, color: "#7b8fa3", marginTop: 4, flexWrap: "wrap" }}>
                        {s.calldate ? `Call: ${s.calldate}` : s.plan_mode ? `Plan: ${s.plan_mode}` : ""}
                      </Text>
                    </View>

                    <View style={styles.yesNoRow}>
                      {/* Plan control: we use responder handlers to swallow the touch so outer TouchableOpacity won't fire */}
                      <View
                        onStartShouldSetResponder={() => true}
                        onResponderRelease={() => handlePlanNavigate(s)}
                        style={[styles.smallPill, styles.smallPillYes]}
                      >
                        <Text style={[styles.smallPillText, styles.smallPillTextYes]}>Plan</Text>
                      </View>

                      <View style={{ marginLeft: 8, minWidth: 64, alignItems: "center", justifyContent: "center" }}>
                        {isThisSkipping ? (
                          <View style={{ paddingHorizontal: 8 }}>
                            <ActivityIndicator size="small" color={BLUE} />
                          </View>
                        ) : (
                          <Pressable style={[styles.smallPill, styles.smallPillNo]} onPress={() => onSkipPress(s)}>
                            <Text style={[styles.smallPillText, styles.smallPillTextNo]}>Skip</Text>
                          </Pressable>
                        )}
                      </View>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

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

  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    minWidth: 0,
  },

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

  titleContainer: {
    flex: 1,
    minWidth: 0,
  },

  cardTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#15314a",
  },

  apiMsg: {
    color: "#06080aff",
    fontSize: 12,
    marginTop: 2,
  },

  generateBtn: {
    backgroundColor: BLUE,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 12,
    minWidth: 86,
  },
  generateTxt: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 13,
  },

  slide: {
    backgroundColor: "transparent",
    paddingVertical: 6,
    borderRadius: 10,
    overflow: "hidden",
  },

  suggText: {
    color: "#263543",
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
    flexShrink: 1,
    flexWrap: "wrap",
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
    color: "#010406ff",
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
    marginRight: 8,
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
    backgroundColor: "transparent",
    opacity: 0.25,
  },
  dotActive: {
    opacity: 1,
  },
});
