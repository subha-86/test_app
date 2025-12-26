import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    ImageBackground,
    Pressable,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import {
    RichEditor,
    RichToolbar,
    actions,
} from "react-native-pell-rich-editor";
import RenderHTML from "react-native-render-html";
import { useAuthApi } from "../hooks/authApi";
const BACKGROUND = require("../../assets/images/background.png");

export default function MailDraftPage() {
  const { post_plan_id } = useLocalSearchParams<{ post_plan_id?: string }>();
  const { get, post, isLoaded, isSignedIn } = useAuthApi();
  const router = useRouter();

  const richRef = useRef<RichEditor>(null);

  const [loading, setLoading] = useState(true);
  const [notGenerated, setNotGenerated] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);

  // Draft meta
  const [draftId, setDraftId] = useState("");

  // Editable fields
  const [subject, setSubject] = useState("");
  const [to, setTo] = useState("");
  const [cc, setCc] = useState("");
  const [body, setBody] = useState("");

  /* ---------------- LOAD DRAFT ---------------- */
  useEffect(() => {
    if (!isLoaded || !isSignedIn || !post_plan_id) return;
    loadDraft();
  }, [isLoaded, isSignedIn, post_plan_id]);

  const loadDraft = async () => {
    setLoading(true);
    setNotGenerated(false);

    try {
      const res = await get(`calendar/draft/${post_plan_id}`);

      if (!res?.success) {
        setNotGenerated(true);
        return;
      }

      const d = res.data;
      setDraftId(d.draft_id);
      setSubject(d.subject || "");
      setTo((d.to || []).join(", "));
      setCc((d.cc || []).join(", "));
      setBody(d.body_html || d.snippet || "");
    } catch {
      setNotGenerated(true);
    } finally {
      setLoading(false);
    }
  };

  /* ---------------- SAVE (alert only here) ---------------- */
  const saveDraft = async (silent = false) => {
    if (!draftId) return;

    try {
      setSaving(true);

      await post("email-ai/google/edit-draft", {
        draft_id: draftId,
        subject,
        to: to.split(",").map(v => v.trim()).filter(Boolean),
        cc: cc.split(",").map(v => v.trim()).filter(Boolean),
        body,
        importance: "high",
      });

      // ✅ Alert ONLY when user taps save icon
      if (!silent) {
        Alert.alert("Saved", "Draft updated successfully");
      }

      setEditMode(false);
    } catch {
      Alert.alert("Error", "Failed to save draft");
      throw new Error("save_failed");
    } finally {
      setSaving(false);
    }
  };

  /* ---------------- SEND (silent save + send) ---------------- */
  const sendMail = async () => {
    if (!draftId) return;

    try {
      setSending(true);

      // 🔕 Silent save (no alert)
      await saveDraft(true);

      await post("email-ai/google/send-draft", {
        draft_id: draftId,
      });

      Alert.alert("Success", "Mail sent successfully", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch {
      Alert.alert("Error", "Failed to send mail");
    } finally {
      setSending(false);
    }
  };

  /* ---------------- HEADER ---------------- */
  const Header = () => (
    <View style={styles.header}>
      <Pressable onPress={() => router.replace("/(tabs)/prePlanCalander")}>
        <Text style={styles.back}>←</Text>
      </Pressable>

      <Text style={styles.title}>Mail Draft</Text>

      <Pressable
        onPress={editMode ? () => saveDraft(false) : () => setEditMode(true)}
      >
        <Text style={styles.editIcon}>
          {editMode ? "save" : "create"}
        </Text>
      </Pressable>
    </View>
  );

  /* ---------------- UI ---------------- */
  return (
    <ImageBackground
    source={BACKGROUND}
    style={{ flex: 1 }}
    resizeMode="cover"
  >
    <SafeAreaView style={styles.safe}>
      <Header />

      {loading ? (
        <ActivityIndicator size="large" style={{ marginTop: 40 }} />
      ) : notGenerated ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Draft not generated yet</Text>
          <Text style={styles.emptySub}>
            We’ll notify you once it’s generated.
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {/* SUBJECT */}
          <Text style={styles.label}>Subject</Text>
          <TextInput
            value={subject}
            editable={editMode}
            onChangeText={setSubject}
            style={[styles.input, !editMode && styles.readOnly]}
          />

          {/* TO */}
          <Text style={styles.label}>To</Text>
          <TextInput
            value={to}
            editable={editMode}
            onChangeText={setTo}
            style={[styles.input, !editMode && styles.readOnly]}
            placeholder="Comma separated emails"
          />

          {/* CC */}
          <Text style={styles.label}>CC</Text>
          <TextInput
            value={cc}
            editable={editMode}
            onChangeText={setCc}
            style={[styles.input, !editMode && styles.readOnly]}
          />

          {/* BODY */}
          <Text style={styles.label}>Mail Body</Text>

          {editMode ? (
            <>
              <RichEditor
                ref={richRef}
                initialContentHTML={body}
                style={styles.richEditor}
                placeholder="Type your email here..."
                editorInitializedCallback={() => {
                  richRef.current?.setContentHTML(body);
                }}
                onChange={setBody}
              />

              <RichToolbar
                editor={richRef}
                actions={[
                  actions.setBold,
                  actions.setItalic,
                  actions.setUnderline,
                  actions.insertBulletsList,
                  actions.insertOrderedList,
                  actions.insertLink,
                ]}
                style={styles.richToolbar}
              />
            </>
          ) : (
            <RenderHTML contentWidth={360} source={{ html: body }} />
          )}

          {/* SEND */}
          <View style={styles.footer}>
            <Pressable
              style={styles.sendBtn}
              onPress={sendMail}
              disabled={sending || saving}
            >
              <Text style={styles.sendTxt}>
                {sending ? "Sending..." : "Send Mail"}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
    </ImageBackground>
  );
}

/* ---------------- STYLES ---------------- */
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "transparent" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    backgroundColor: "transparent",
  },
  back: { color: "#0b0b0bff", fontSize: 20, fontWeight: "700" },
  title: {
    flex: 1,
    textAlign: "center",
    color: "#0d0d0dff",
    fontSize: 30,
    fontWeight: "800",
  },
  editIcon: { fontSize: 30, color: "#080808ff" },

  content: { padding: 16 },
  label: {
    marginTop: 14,
    fontSize: 13,
    fontWeight: "700",
    color: "#5a6b7c",
  },
  input: {
    borderWidth: 1,
    borderColor: "#d6e0f6",
    borderRadius: 8,
    padding: 10,
    marginTop: 6,
    backgroundColor: "#fff",
  },
  readOnly: { backgroundColor: "#f2f6ff" },

  richEditor: {
    minHeight: 220,
    borderWidth: 1,
    borderColor: "#d6e0f6",
    borderRadius: 8,
    marginTop: 6,
  },
  richToolbar: {
    backgroundColor: "#f2f6ff",
    borderRadius: 8,
    marginTop: 6,
  },

  footer: { marginTop: 28 },
  sendBtn: {
    backgroundColor: "#F57C00",
    padding: 14,
    borderRadius: 12,
  },
  sendTxt: {
    color: "#fff",
    fontWeight: "800",
    textAlign: "center",
    fontSize: 16,
  },

  empty: {
    marginTop: 80,
    alignItems: "center",
    padding: 20,
  },
  emptyTitle: { fontSize: 18, fontWeight: "800", color: "#15314a" },
  emptySub: {
    marginTop: 6,
    color: "#6f7a88",
    textAlign: "center",
  },
});
