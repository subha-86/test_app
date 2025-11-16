import { getClerkInstance } from "@clerk/clerk-expo";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import React, { JSX, useEffect, useState } from "react"; // 👈 Import useEffect
import {
    ActivityIndicator,
    Alert,
    Image,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { useAuthApi } from "../hooks/authApi";

// --- Constants & Color Palette ---
const BRAND_COLOR = "#1D4ED8";
const ACCENT_COLOR = "#38A169";
const LIGHT_BACKGROUND = "#f4f7fb";
const CARD_COLOR = "#FFFFFF";

// --- Type Definitions ---
type ScanResponse = {
    address?: string | null;
    city?: string | null;
    company_name?: string | null;
    company_short_name?: string | null;
    country_code?: string | null;
    email?: string | null;
    phone_number?: string | null;
    sales_person?: string | null;
    state?: string | null;
    website?: string | null;
};

// --- Component Start ---
export default function VisitingCardScannerScreen(): JSX.Element {
    const { api } = useAuthApi();
    const [imageUri, setImageUri] = useState<string | null>(null);
    const [uploading, setUploading] = useState(false);
    const [scanned, setScanned] = useState<ScanResponse | null>(null);
    const [editing, setEditing] = useState<ScanResponse | null>(null);
    const [saving, setSaving] = useState(false);

    // Helper to derive filename & mime from uri
    function deriveNameAndType(uri: string) {
        // ... (function implementation remains the same)
        const parts = uri.split("/");
        const rawName = parts[parts.length - 1] || "photo.jpg";
        const dotIdx = rawName.lastIndexOf(".");
        const ext = dotIdx >= 0 ? rawName.substring(dotIdx + 1) : "jpg";
        const name = rawName;
        let mime = "image/jpeg";
        if (ext.toLowerCase() === "png") mime = "image/png";
        else if (ext.toLowerCase() === "heic") mime = "image/heic";
        else if (ext.toLowerCase() === "jpg" || ext.toLowerCase() === "jpeg")
            mime = "image/jpeg";
        return { name, type: mime };
    }

    // Open camera, take photo
    async function openCamera() {
        try {
            const perm = await ImagePicker.requestCameraPermissionsAsync();
            if (perm.status !== "granted") {
                Alert.alert(
                    "Permission required",
                    "Camera permission is required to scan visiting cards."
                );
                return;
            }
            const result = await ImagePicker.launchCameraAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                quality: 0.8,
                base64: false,
                allowsEditing: true,
                aspect: [3, 2],
            });
            if (!result.canceled) {
                // Set the image URI, which will trigger the auto-scan effect
                setImageUri(result.assets[0].uri);
                setScanned(null);
                setEditing(null);
            }
        } catch (err) {
            console.warn("openCamera error:", err);
            Alert.alert("Camera error", String(err));
        }
    }

    // Upload captured image to /scanner/visiting-card
    async function uploadImageAndScan() {
        if (!imageUri) return; // Only run if an image exists
        
        // Prevent running if already uploading or if scan result is already present
        if (uploading || scanned) return; 

        setUploading(true);
        try {
            // ... (API call setup remains the same)
            const clerk = getClerkInstance();
            const token = await clerk?.session?.getToken({ skipCache: true });
            const { name, type } = deriveNameAndType(imageUri);
            const form = new FormData();
            // @ts-ignore
            form.append("image", { uri: imageUri, name, type });

            const headers: Record<string, string> = {};
            headers["Content-Type"] = "multipart/form-data";

            const resp = await api.post("/scanner/visiting-card", form, {
                headers,
            });

            // FIX: Extract the actual scan data from the nested 'data.data' property
            const fullResponse = resp.data as any;
            const data = fullResponse.data.data as ScanResponse;
            const message = fullResponse.data.message || "Scan successful.";

            if (!data) {
                throw new Error(message || "Scan returned successfully but no data was extracted.");
            }

            setScanned(data);
            setEditing({ ...data }); // create a copy for editing

        } catch (e: any) {
            console.error("uploadImageAndScan error:", e);
            Alert.alert(
                "Upload/scan failed",
                e?.response?.data?.message || String(e.message || e)
            );
        } finally {
            setUploading(false);
        }
    }

    // Save edited details to /scanner/add-details
    // ... (saveScannedDetails function remains the same)
    async function saveScannedDetails() {
        if (!editing) {
            Alert.alert("No details", "Nothing to save.");
            return;
        }
        setSaving(true);
        try {
            const headers: Record<string, string> = {};

            await api.post("/scanner/add-details", editing, { headers });
            Alert.alert("Success 🎉", "Details saved successfully as a new contact!");
            // Reset state after successful save
            setImageUri(null);
            setScanned(null);
            setEditing(null);
        } catch (e: any) {
            console.error("saveScannedDetails error:", e);
            Alert.alert(
                "Save failed",
                e?.response?.data?.message || String(e.message || e)
            );
        } finally {
            setSaving(false);
        }
    }

    // UI helper: render editable fields when scanned present
    // ... (renderEditor function remains the same)
    function renderEditor() {
        if (!editing) return null;
        const keys: (keyof ScanResponse)[] = [
            "sales_person",
            "company_name",
            "company_short_name",
            "phone_number",
            "email",
            "website",
            "address",
            "city",
            "state",
            "country_code",
        ];
        return (
            <View style={styles.card}>
                <Text style={styles.cardTitle}>
                    <Ionicons name="create-outline" size={20} color={BRAND_COLOR} /> Edit
                    Details
                </Text>
                {keys.map((k) => (
                    <View key={String(k)} style={styles.fieldRow}>
                        <Text style={styles.fieldLabel}>
                            {k.replace(/_/g, " ").toUpperCase()}
                        </Text>
                        <TextInput
                            style={styles.fieldInput}
                            value={editing[k] ?? ""}
                            onChangeText={(t) =>
                                setEditing((s) => ({ ...(s ?? {}), [k]: t }))
                            }
                            placeholder={`Enter ${k.replace(/_/g, " ")}`}
                            autoCapitalize={k.includes("name") ? "words" : "none"}
                            keyboardType={
                                k.includes("phone")
                                    ? "phone-pad"
                                    : k.includes("email")
                                    ? "email-address"
                                    : "default"
                            }
                        />
                    </View>
                ))}

                <TouchableOpacity
                    style={[styles.actionButton, styles.saveButton]}
                    onPress={saveScannedDetails}
                    disabled={saving}
                >
                    {saving ? (
                        <ActivityIndicator color={CARD_COLOR} />
                    ) : (
                        <>
                            <Ionicons
                                name="save-outline"
                                size={20}
                                color={CARD_COLOR}
                            />
                            <Text style={styles.buttonText}>Save Contact Details</Text>
                        </>
                    )}
                </TouchableOpacity>
            </View>
        );
    }

    // 🌟 AUTOMATIC BEHAVIOR 1: Open camera on mount
    useEffect(() => {
        openCamera();
    }, []); // Empty dependency array ensures it runs once on component mount

    // 🌟 AUTOMATIC BEHAVIOR 2: Scan image when URI is set
    useEffect(() => {
        if (imageUri) {
            // Wait for a brief moment to ensure state updates
            const timeout = setTimeout(() => {
                uploadImageAndScan();
            }, 100); 
            return () => clearTimeout(timeout);
        }
    }, [imageUri]); // Runs whenever imageUri changes

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={styles.container}
        >
            <ScrollView contentContainerStyle={styles.scroll}>
                <Text style={styles.title}>
                    <MaterialCommunityIcons
                        name="credit-card-scan-outline"
                        size={24}
                        color={BRAND_COLOR}
                    />{" "}
                    Visiting Card Scanner
                </Text>

                {/* --- Image Preview Section --- */}
                <View style={[styles.card, styles.previewCard]}>
                    <Text style={styles.cardTitle}>
                        <Ionicons
                            name="image-outline"
                            size={18}
                            color={BRAND_COLOR}
                        />{" "}
                        Card Image Preview
                    </Text>
                    <View style={styles.previewBox}>
                        {imageUri ? (
                            <Image
                                source={{ uri: imageUri }}
                                style={styles.previewImage}
                            />
                        ) : (
                            <View style={styles.placeholder}>
                                <Ionicons
                                    name="camera-outline"
                                    size={40}
                                    color="#999"
                                />
                                <Text style={{ color: "#999", marginTop: 8 }}>
                                    Opening Camera...
                                </Text>
                            </View>
                        )}
                    </View>
                    <View style={styles.row}>
                        {/* Only the "Capture Card" button is necessary now, as the scan is automatic */}
                        <TouchableOpacity
                            style={[styles.actionButton, styles.cameraButton]}
                            onPress={openCamera}
                            disabled={uploading}
                        >
                            <Ionicons
                                name="camera-outline"
                                size={20}
                                color={CARD_COLOR}
                            />
                            <Text style={styles.buttonText}>Capture New Card</Text>
                        </TouchableOpacity>

                        {/* Scan status now replaces the manual scan button */}
                        {uploading && (
                            <View style={[styles.actionButton, styles.scanStatus]}>
                                <ActivityIndicator color={BRAND_COLOR} />
                                <Text style={{ color: BRAND_COLOR, fontWeight: "bold" }}>Scanning...</Text>
                            </View>
                        )}
                        
                    </View>
                </View>

                {/* --- Scan Result Section (Hidden if editing) --- */}
                {scanned && !editing && (
                    <View style={[styles.card, styles.scanResult]}>
                        <Text style={styles.cardTitle}>
                            <Ionicons
                                name="checkmark-circle-outline"
                                size={20}
                                color={ACCENT_COLOR}
                            />{" "}
                            Scan Result Ready
                        </Text>

                        <View style={styles.resultTable}>
                            {Object.entries(scanned).map(([k, v]) =>
                                v ? (
                                    <View key={k} style={styles.resultRow}>
                                        <Text style={styles.resultKey}>
                                            {k.replace(/_/g, " ")}:
                                        </Text>
                                        <Text style={styles.resultVal}>
                                            {String(v)}
                                        </Text>
                                    </View>
                                ) : null
                            )}
                        </View>

                        <TouchableOpacity
                            style={[styles.actionButton, styles.editButton]}
                            onPress={() => setEditing(scanned)}
                        >
                            <Ionicons
                                name="create-outline"
                                size={20}
                                color={BRAND_COLOR}
                            />
                            <Text
                                style={[
                                    styles.buttonText,
                                    { color: BRAND_COLOR },
                                ]}
                            >
                                Edit / Finalize
                            </Text>
                        </TouchableOpacity>
                    </View>
                )}

                {/* --- Editor Section --- */}
                {renderEditor()}
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

// --- Stylesheet (Added new scanStatus style) ---
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: LIGHT_BACKGROUND },
    scroll: { padding: 18, paddingBottom: 60, gap: 15 },
    title: {
        fontSize: 22,
        fontWeight: "bold",
        marginBottom: 12,
        color: "#333",
    },
    card: {
        backgroundColor: CARD_COLOR,
        borderRadius: 12,
        padding: 15,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
    },
    cardTitle: {
        fontSize: 17,
        fontWeight: "700",
        color: "#333",
        marginBottom: 10,
        paddingBottom: 5,
        borderBottomWidth: 1,
        borderBottomColor: "#f0f0f0",
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
    },
    previewCard: {
        marginBottom: 5,
    },
    previewBox: {
        height: 180,
        borderWidth: 2,
        borderColor: "#eee",
        borderStyle: "dashed",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 15,
        borderRadius: 8,
        overflow: "hidden",
        backgroundColor: "#fafafa",
    },
    placeholder: {
        alignItems: "center",
    },
    previewImage: { width: "100%", height: "100%", resizeMode: "cover" },
    row: { flexDirection: "row", justifyContent: "space-between", gap: 10 },
    actionButton: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 12,
        borderRadius: 8,
        gap: 8,
    },
    buttonText: { color: CARD_COLOR, fontWeight: "bold", fontSize: 16 },
    cameraButton: {
        backgroundColor: BRAND_COLOR,
    },
    scanStatus: {
        backgroundColor: "#E0F2FE",
        borderWidth: 1,
        borderColor: BRAND_COLOR,
    },
    scanResult: {
        backgroundColor: "#E0F2FE",
        borderWidth: 0,
    },
    resultTable: { marginTop: 5, marginBottom: 15 },
    resultRow: {
        flexDirection: "row",
        paddingVertical: 6,
        borderBottomWidth: 1,
        borderBottomColor: "#BBE1FA",
    },
    resultKey: {
        fontWeight: "600",
        width: 120,
        color: "#0B3B7A",
        fontSize: 14,
    },
    resultVal: { flex: 1, color: "#333", fontSize: 14 },
    editButton: {
        backgroundColor: "#F5F5F5",
        borderWidth: 1,
        borderColor: BRAND_COLOR,
    },
    fieldRow: { marginBottom: 12 },
    fieldLabel: {
        fontSize: 13,
        color: "#555",
        marginBottom: 4,
        fontWeight: "600",
    },
    fieldInput: {
        borderWidth: 1,
        borderColor: "#ddd",
        borderRadius: 8,
        padding: 10,
        height: 48,
        backgroundColor: "#fff",
        fontSize: 16,
    },
    saveButton: {
        backgroundColor: ACCENT_COLOR,
        marginTop: 10,
    },
});