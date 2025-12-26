// // app/components/StatisticsCard.tsx
// import React, { useEffect, useMemo, useState } from "react";
// import {
//   ActivityIndicator,
//   Alert,
//   Dimensions,
//   Image,
//   ScrollView,
//   StyleSheet,
//   Text,
//   TouchableOpacity,
//   View
// } from "react-native";
// import { StackedBarChart } from "react-native-chart-kit";

// // Assuming useAuthApi is available relative to this component
// import { useAuthApi } from "../hooks/authApi";

// import trophy from "../../assets/images/Cup silver.png";

// const screenWidth = Dimensions.get("window").width;
// // Keep this as base screen width minus card paddings
// const CHART_WIDTH = screenWidth - 28 - 28; // ScreenWidth - (14*2) Card Padding - (14*2) Inner Chart Spacing (approx)

// // Choose how wide each bar should be when we need horizontal scrolling
// const BAR_WIDTH = 60; // px per label (tweak this to be wider/narrower)

// // --- Data Structure Definitions ---
// interface MeetingBreakdown {
//   "Direct Meetings": number;
//   "Phone Calls": number;
//   "Business Meetings": number;
// }

// interface MeetingsData {
//   [key: string]: MeetingBreakdown; // keys are '0'-'11' for monthly, '1'-'4' for quarterly or date strings
// }

// interface MeetingsApiResponse {
//   data: {
//     monthly: MeetingsData;
//     quarterly: MeetingsData;
//     yearly: MeetingBreakdown;
//   };
//   success: boolean;
//   error_message: string | null;
// }

// interface TransformedChartData {
//   labels: string[];
//   data: number[][];
//   barColors: string[];
//   legend: string[];
// }

// // Map for chart data series and colors
// const CHART_SERIES_MAP = {
//   "Direct Meetings": "#6A1B9A", // Purple
//   "Phone Calls": "#00ACC1", // Cyan
//   "Business Meetings": "#FFD54F", // Yellow
// };

// const MONTH_NAMES = [
//   "Jan", "Feb", "Mar", "Apr", "May", "Jun",
//   "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
// ];
// const QUARTER_NAMES = ["Q1", "Q2", "Q3", "Q4"];

// /**
//  * Robust transform function:
//  * - Accepts keys that are numeric indices (0..11 or 1..12), day-month-year strings (dd-mm-yyyy),
//  *   ISO (yyyy-mm-dd), short month names, or quarter keys.
//  * - Aggregates by month index (0..11) for monthly period.
//  * - Aggregates by quarter index (0..3) for quarterly period.
//  */
// const transformDataForChart = (
//   data: MeetingsData,
//   period: 'monthly' | 'quarterly'
// ): TransformedChartData => {
//   const seriesKeys = Object.keys(CHART_SERIES_MAP) as (keyof MeetingBreakdown)[];
//   const legend = seriesKeys.map(k => String(k));

//   // empty fallback
//   if (!data || Object.keys(data).length === 0) {
//     if (period === 'monthly') {
//       return {
//         labels: MONTH_NAMES,
//         data: new Array(12).fill(0).map(() => seriesKeys.map(() => 0)),
//         barColors: Object.values(CHART_SERIES_MAP),
//         legend,
//       };
//     }
//     return {
//       labels: QUARTER_NAMES,
//       data: new Array(4).fill(0).map(() => seriesKeys.map(() => 0)),
//       barColors: Object.values(CHART_SERIES_MAP),
//       legend,
//     };
//   }

//   // helper: try parse month index (0..11) from possible key formats
//   const tryParseMonthFromKey = (k: string): number | null => {
//     const trimmed = k.trim();

//     // numeric index (0..11 or 1..12)
//     if (/^\d+$/.test(trimmed)) {
//       const n = parseInt(trimmed, 10);
//       if (n >= 0 && n <= 11) return n;
//       if (n >= 1 && n <= 12) return n - 1;
//     }

//     // dd-mm(-yyyy)
//     const dmy = trimmed.match(/^(\d{1,2})-(\d{1,2})(?:-(\d{2,4}))?$/);
//     if (dmy) {
//       const month = parseInt(dmy[2], 10);
//       if (!Number.isNaN(month)) return Math.max(0, Math.min(11, month - 1));
//     }

//     // yyyy-mm-dd or yyyy-m-d
//     const ymd = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
//     if (ymd) {
//       const month = parseInt(ymd[2], 10);
//       if (!Number.isNaN(month)) return Math.max(0, Math.min(11, month - 1));
//     }

//     // check for month name or abbreviation
//     const lower = trimmed.toLowerCase();
//     for (let i = 0; i < MONTH_NAMES.length; i++) {
//       const full = MONTH_NAMES[i].toLowerCase(); // "jan"
//       if (lower === full || lower.startsWith(full) || full.startsWith(lower)) return i;
//       // also try full month names case (e.g., "October")
//       // create full month string for matching
//       const fullLong = new Date(2000, i, 1).toLocaleString('en-US', { month: 'long' }).toLowerCase();
//       if (lower === fullLong || lower.startsWith(fullLong) || fullLong.startsWith(lower)) return i;
//     }

//     return null;
//   };

//   // helper: parse quarter index (0..3)
//   const tryParseQuarter = (k: string): number | null => {
//     const trimmed = k.trim().toLowerCase();
//     // patterns: "q1", "1", "Q1 (Jan-Mar)", "quarter 1"
//     const qmatch = trimmed.match(/^q?([1-4])$/i);
//     if (qmatch) {
//       const n = parseInt(qmatch[1], 10);
//       return n - 1;
//     }
//     const qmatch2 = trimmed.match(/quarter\s*([1-4])/i);
//     if (qmatch2) return parseInt(qmatch2[1], 10) - 1;

//     // try numeric keys where 1..4 map to quarters
//     if (/^\d+$/.test(trimmed)) {
//       const n = parseInt(trimmed, 10);
//       if (n >= 1 && n <= 4) return n - 1;
//     }

//     return null;
//   };

//   if (period === 'monthly') {
//     const agg = new Map<number, MeetingBreakdown>();

//     for (const rawKey of Object.keys(data)) {
//       const item = data[rawKey];
//       const mIndex = tryParseMonthFromKey(rawKey);
//       if (mIndex === null) {
//         // skip unknown keys (we could optionally attempt to extract month from nested values)
//         continue;
//       }
//       const existing = agg.get(mIndex) ?? { "Direct Meetings": 0, "Phone Calls": 0, "Business Meetings": 0 };
//       for (const sk of seriesKeys) {
//         const v = item?.[sk] ?? 0;
//         existing[sk] = (existing[sk] || 0) + (typeof v === 'number' ? v : 0);
//       }
//       agg.set(mIndex, existing);
//     }

//     // If agg is empty, fallback to zero-filled 12 months
//     if (agg.size === 0) {
//       return {
//         labels: MONTH_NAMES,
//         data: new Array(12).fill(0).map(() => seriesKeys.map(() => 0)),
//         barColors: Object.values(CHART_SERIES_MAP),
//         legend,
//       };
//     }

//     // Build sorted month indices present in data (we show only months that exist to avoid clutter).
//     const monthIndices = Array.from(new Set(Array.from(agg.keys()).sort((a, b) => a - b)));
//     const labels = monthIndices.map(i => MONTH_NAMES[i] ?? String(i));
//     const chartData = monthIndices.map(i => seriesKeys.map(s => agg.get(i)?.[s] ?? 0));

//     return {
//       labels,
//       data: chartData,
//       barColors: Object.values(CHART_SERIES_MAP),
//       legend,
//     };
//   } else {
//     // quarterly
//     const agg = new Map<number, MeetingBreakdown>();

//     for (const rawKey of Object.keys(data)) {
//       const item = data[rawKey];
//       const qIndex = tryParseQuarter(rawKey);
//       if (qIndex === null) continue;
//       const existing = agg.get(qIndex) ?? { "Direct Meetings": 0, "Phone Calls": 0, "Business Meetings": 0 };
//       for (const sk of Object.keys(CHART_SERIES_MAP) as (keyof MeetingBreakdown)[]) {
//         const v = item?.[sk] ?? 0;
//         existing[sk] = (existing[sk] || 0) + (typeof v === 'number' ? v : 0);
//       }
//       agg.set(qIndex, existing);
//     }

//     if (agg.size === 0) {
//       return {
//         labels: QUARTER_NAMES,
//         data: new Array(4).fill(0).map(() => seriesKeys.map(() => 0)),
//         barColors: Object.values(CHART_SERIES_MAP),
//         legend,
//       };
//     }

//     const quarterIndices = Array.from(new Set(Array.from(agg.keys()).sort((a, b) => a - b)));
//     const labels = quarterIndices.map(i => QUARTER_NAMES[i] ?? `Q${i + 1}`);
//     const chartData = quarterIndices.map(i => Object.keys(CHART_SERIES_MAP).map(s => agg.get(i)?.[s] ?? 0));

//     return {
//       labels,
//       data: chartData,
//       barColors: Object.values(CHART_SERIES_MAP),
//       legend,
//     };
//   }
// };

// export default function StatisticsCard() {
//   const { get } = useAuthApi();

//   const [apiData, setApiData] = useState<MeetingsApiResponse['data'] | null>(null);
//   const [timePeriod, setTimePeriod] = useState<'monthly' | 'quarterly'>('quarterly');
//   const [isLoading, setIsLoading] = useState(true);

//   useEffect(() => {
//     const fetchMeetingsData = async () => {
//       try {
//         const response = await get("crm_data/meetings_split/") as MeetingsApiResponse;
//         if (response?.success && response.data) {
//           setApiData(response.data);
//         } else {
//           console.error("API error:", response?.error_message);
//           Alert.alert("Error", response?.error_message || "Failed to load meetings data.");
//         }
//       } catch (error) {
//         console.error("Fetch error:", error);
//         Alert.alert("Error", "Could not connect to the server to load statistics.");
//       } finally {
//         setIsLoading(false);
//       }
//     };

//     fetchMeetingsData();
//   }, [get]);

//   const chartData = useMemo(() => {
//     if (!apiData) {
//       return {
//         labels: ["-"],
//         data: [[0, 0, 0]],
//         barColors: Object.values(CHART_SERIES_MAP),
//         legend: Object.keys(CHART_SERIES_MAP),
//       };
//     }

//     const rawData = timePeriod === 'monthly' ? apiData.monthly : apiData.quarterly;
//     return transformDataForChart(rawData, timePeriod);
//   }, [apiData, timePeriod]);

//   const chartConfig = {
//     backgroundGradientFrom: "#fbfdff",
//     backgroundGradientTo: "#fbfdff",
//     decimalPlaces: 0,
//     color: (opacity = 1) => `rgba(0,0,0,${opacity * 0.6})`,
//     labelColor: (opacity = 1) => `rgba(80,80,90,${opacity})`,
//     barPercentage: 0.4,
//     style: { borderRadius: 8 },
//     propsForLabels: { fontSize: 12 },
//     propsForVerticalLabels: { fontSize: 11, fontWeight: 'bold' }
//   };

//   const hasChartData = chartData.data.some(stack => stack.some(value => value > 0));

//   // Compute dynamic width: ensure at least CHART_WIDTH, otherwise allocate BAR_WIDTH per label + padding
//   const chartWidth = useMemo(() => {
//     const labelCount = chartData.labels.length || 1;
//     const desired = labelCount * BAR_WIDTH + 40; // small padding for edges
//     return Math.max(CHART_WIDTH, desired);
//   }, [chartData.labels.length]);

//   return (
//     <View style={styles.card}>
//       {/* Header */}
//       <View style={styles.cardHeader}>
//         <View style={styles.headerLeft}>
//           <Image source={trophy} style={styles.icon} resizeMode="contain" />
//           <Text style={styles.cardTitle}>Meetings Statistics</Text>
//         </View>

//         {/* Period Selector */}
//         <View style={styles.periodSelector}>
//           {['quarterly', 'monthly'].map((period) => (
//             <TouchableOpacity
//               key={period}
//               style={[
//                 styles.periodButton,
//                 timePeriod === period && styles.periodButtonActive,
//               ]}
//               onPress={() => setTimePeriod(period as 'monthly' | 'quarterly')}
//             >
//               <Text style={[
//                 styles.periodText,
//                 timePeriod === period && styles.periodTextActive,
//               ]}>
//                 {period === 'monthly' ? 'Monthly' : 'Quarterly'}
//               </Text>
//             </TouchableOpacity>
//           ))}
//         </View>
//       </View>

//       {/* Chart/Loading State */}
//       <View style={styles.chartWrap}>
//         {isLoading ? (
//           <View style={styles.loadingContainer}>
//             <ActivityIndicator size="large" color="#1669B9" />
//             <Text style={styles.loadingText}>Loading Meetings Data...</Text>
//           </View>
//         ) : !hasChartData ? (
//           <View style={styles.loadingContainer}>
//             <Text style={styles.noDataText}>No meetings data available for the selected period.</Text>
//           </View>
//         ) : (
//           <ScrollView
//             horizontal
//             showsHorizontalScrollIndicator={false}
//             contentContainerStyle={{ paddingHorizontal: 6 }}
//           >
//             <StackedBarChart
//               data={chartData}
//               width={chartWidth}
//               height={200}
//               chartConfig={chartConfig}
//               hideLegend={true}
//               withHorizontalLabels={true}
//               style={{ borderRadius: 8 }}
//             />
//           </ScrollView>
//         )}
//       </View>

//       {/* Legend */}
//       <View style={styles.legendRow}>
//         {Object.entries(CHART_SERIES_MAP).map(([label, color]) => (
//           <View key={label} style={styles.legendItem}>
//             <View style={[styles.legendDot, { backgroundColor: color }]} />
//             <Text style={styles.legendText}>{label}</Text>
//           </View>
//         ))}
//       </View>
//     </View>
//   );
// }

// const styles = StyleSheet.create({
//   card: {
//     backgroundColor: "#fff",
//     borderRadius: 12,
//     padding: 14,
//     marginBottom: 14,
//     shadowColor: "#000",
//     shadowOpacity: 0.06,
//     shadowRadius: 8,
//     elevation: 2,
//   },
//   cardHeader: {
//     flexDirection: "row",
//     justifyContent: "space-between",
//     alignItems: "center",
//   },
//   headerLeft: {
//     flexDirection: "row",
//     alignItems: "center",
//   },
//   icon: { width: 28, height: 28, marginRight: 8 },
//   cardTitle: { fontWeight: "800", fontSize: 16, color: "#15314a" },
//   cardSmall: { color: "#9aa0b0" },
//   chartWrap: {
//     marginTop: 12,
//     backgroundColor: "#fbfdff",
//     borderRadius: 8,
//     paddingVertical: 4,
//     minHeight: 200,
//     // ensure children can overflow horizontally (ScrollView will handle)
//     overflow: 'hidden',
//   },
//   legendRow: {
//     flexDirection: "row",
//     justifyContent: "space-between",
//     flexWrap: 'wrap',
//     marginTop: 12,
//     paddingHorizontal: 4
//   },
//   legendItem: {
//     flexDirection: "row",
//     alignItems: "center",
//     marginBottom: 4,
//     marginRight: 10,
//   },
//   legendDot: {
//     width: 14,
//     height: 14,
//     borderRadius: 4,
//     marginRight: 6,
//   },
//   legendText: { color: "#7b8b97", fontSize: 13 },

//   periodSelector: {
//     flexDirection: 'row',
//     backgroundColor: '#eef3f8',
//     borderRadius: 20,
//     padding: 3,
//   },
//   periodButton: {
//     paddingHorizontal: 10,
//     paddingVertical: 5,
//     borderRadius: 18,
//   },
//   periodButtonActive: {
//     backgroundColor: '#fff',
//     shadowColor: '#000',
//     shadowOffset: { width: 0, height: 2 },
//     shadowOpacity: 0.1,
//     shadowRadius: 3,
//     elevation: 3,
//   },
//   periodText: {
//     color: '#7b8b97',
//     fontSize: 13,
//     fontWeight: '600',
//   },
//   periodTextActive: {
//     color: '#15314a',
//   },
//   loadingContainer: {
//     flex: 1,
//     justifyContent: 'center',
//     alignItems: 'center',
//     height: 200,
//     borderRadius: 8,
//     backgroundColor: "#fbfdff",
//   },
//   loadingText: {
//     marginTop: 10,
//     color: '#7b8b97',
//     fontSize: 14,
//   },
//   noDataText: {
//     textAlign: 'center',
//     color: '#7b8b97',
//     fontSize: 14,
//     padding: 20,
//   },
// });
