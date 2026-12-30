import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useHameliUi } from "../../src/hooks/useTheme";
import { useAppStore, type QualityPreset } from "../../src/store/useAppStore";
import type { ThemeMode } from "../../src/theme";

export default function SettingsScreen() {
  const { theme, t, isRtl } = useHameliUi();
  const {
    language,
    themeMode,
    defaultQuality,
    mp3BitrateKbps,
    parallelConnections,
    otaWifiAutoUpdate,
    otaVersion,
    otaLastUpdatedAt,
    otaChecking,
    instagramCookie,
    facebookCookie,
    setLanguage,
    setThemeMode,
    setDefaultQuality,
    setMp3Bitrate,
    setParallelConnections,
    setOtaWifiAutoUpdate,
    saveSecureCookies,
    checkOtaUpdatesNow,
  } = useAppStore();

  const [igInput, setIgInput] = useState(instagramCookie);
  const [fbInput, setFbInput] = useState(facebookCookie);

  const rowDir = isRtl ? "row-reverse" : "row";
  const alignText = isRtl ? "right" : "left";

  const handleSaveCookies = async () => {
    await saveSecureCookies(igInput, fbInput);
    Alert.alert(t.settings.savedToast);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.canvas }]} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={[styles.title, { color: theme.textPrimary, textAlign: alignText }]}>
          {t.settings.title}
        </Text>

        {/* OTA Extractor Updates Card */}
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.cardTitle, { color: theme.textPrimary, textAlign: alignText }]}>
            {t.settings.otaTitle}
          </Text>

          <View style={[styles.row, { borderBottomColor: theme.divider, flexDirection: rowDir }]}>
            <Text style={[styles.label, { color: theme.textSecondary }]}>
              {t.settings.otaVersion}
            </Text>
            <Text style={[styles.value, { color: theme.textPrimary }]}>{otaVersion}</Text>
          </View>

          <View style={[styles.row, { borderBottomColor: theme.divider, flexDirection: rowDir }]}>
            <Text style={[styles.label, { color: theme.textSecondary }]}>
              {t.settings.otaLastChecked}
            </Text>
            <Text style={[styles.value, { color: theme.textPrimary }]}>
              {otaLastUpdatedAt ?? "—"}
            </Text>
          </View>

          <View style={[styles.row, { borderBottomColor: theme.divider, flexDirection: rowDir }]}>
            <Text style={[styles.label, { color: theme.textPrimary }]}>
              {t.settings.otaWifiOnly}
            </Text>
            <Switch
              value={otaWifiAutoUpdate}
              onValueChange={setOtaWifiAutoUpdate}
              trackColor={{ false: theme.divider, true: theme.emerald }}
              thumbColor="#F8FAFC"
            />
          </View>

          <Pressable
            disabled={otaChecking}
            onPress={() => void checkOtaUpdatesNow()}
            style={[
              styles.primaryBtn,
              { backgroundColor: theme.primaryButtonBg, opacity: otaChecking ? 0.65 : 1 },
            ]}
          >
            {otaChecking ? (
              <ActivityIndicator size="small" color={theme.primaryButtonText} />
            ) : (
              <Text style={[styles.primaryBtnText, { color: theme.primaryButtonText }]}>
                {t.settings.otaCheckNow}
              </Text>
            )}
          </Pressable>
        </View>

        {/* Download Defaults Card */}
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.cardTitle, { color: theme.textPrimary, textAlign: alignText }]}>
            {t.settings.defaultsTitle}
          </Text>

          <Text style={[styles.subLabel, { color: theme.textSecondary, textAlign: alignText }]}>
            {t.settings.defaultQuality}
          </Text>
          <View style={[styles.pillGroup, { flexDirection: rowDir }]}>
            {(["Best", "1080p", "720p", "480p", "360p"] as QualityPreset[]).map((q) => {
              const active = defaultQuality === q;
              return (
                <Pressable
                  key={q}
                  onPress={() => setDefaultQuality(q)}
                  style={[
                    styles.pill,
                    {
                      backgroundColor: active ? theme.pillActiveBg : theme.pillInactiveBg,
                      borderColor: active ? theme.pillActiveBorder : theme.pillInactiveBorder,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.pillText,
                      { color: active ? theme.pillActiveText : theme.pillInactiveText },
                    ]}
                  >
                    {q}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.subLabel, { color: theme.textSecondary, textAlign: alignText }]}>
            {t.settings.mp3Bitrate}
          </Text>
          <View style={[styles.pillGroup, { flexDirection: rowDir }]}>
            {([128, 192, 320] as const).map((br) => {
              const active = mp3BitrateKbps === br;
              return (
                <Pressable
                  key={br}
                  onPress={() => setMp3Bitrate(br)}
                  style={[
                    styles.pill,
                    {
                      backgroundColor: active ? theme.pillActiveBg : theme.pillInactiveBg,
                      borderColor: active ? theme.pillActiveBorder : theme.pillInactiveBorder,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.pillText,
                      { color: active ? theme.pillActiveText : theme.pillInactiveText },
                    ]}
                  >
                    {br} kbps
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.subLabel, { color: theme.textSecondary, textAlign: alignText }]}>
            {t.settings.parallelConnections}
          </Text>
          <View style={[styles.pillGroup, { flexDirection: rowDir }]}>
            {([4, 6, 8] as const).map((c) => {
              const active = parallelConnections === c;
              return (
                <Pressable
                  key={c}
                  onPress={() => setParallelConnections(c)}
                  style={[
                    styles.pill,
                    {
                      backgroundColor: active ? theme.pillActiveBg : theme.pillInactiveBg,
                      borderColor: active ? theme.pillActiveBorder : theme.pillInactiveBorder,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.pillText,
                      { color: active ? theme.pillActiveText : theme.pillInactiveText },
                    ]}
                  >
                    {c}x
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Appearance & Language Card (Desktop Settings style) */}
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.cardTitle, { color: theme.textPrimary, textAlign: alignText }]}>
            {t.settings.appearanceTitle}
          </Text>

          <View style={[styles.row, { borderBottomColor: theme.divider, flexDirection: rowDir }]}>
            <Text style={[styles.label, { color: theme.textPrimary }]}>{t.settings.theme}</Text>
            <View style={[styles.pillGroup, { flexDirection: rowDir }]}>
              {(
                [
                  { id: "Dark", label: t.settings.themeDark },
                  { id: "Light", label: t.settings.themeLight },
                  { id: "Auto", label: t.settings.themeAuto },
                ] as { id: ThemeMode; label: string }[]
              ).map((m) => {
                const active = themeMode === m.id;
                return (
                  <Pressable
                    key={m.id}
                    onPress={() => setThemeMode(m.id)}
                    style={[
                      styles.pill,
                      {
                        backgroundColor: active ? theme.pillActiveBg : theme.pillInactiveBg,
                        borderColor: active ? theme.pillActiveBorder : theme.pillInactiveBorder,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        { color: active ? theme.pillActiveText : theme.pillInactiveText },
                      ]}
                    >
                      {m.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={[styles.row, { borderBottomWidth: 0, flexDirection: rowDir }]}>
            <Text style={[styles.label, { color: theme.textPrimary }]}>{t.settings.language}</Text>
            <View style={[styles.pillGroup, { flexDirection: rowDir }]}>
              {(
                [
                  { id: "ar", label: "العربية (RTL)" },
                  { id: "en", label: "English (LTR)" },
                ] as const
              ).map((lang) => {
                const active = language === lang.id;
                return (
                  <Pressable
                    key={lang.id}
                    onPress={() => setLanguage(lang.id)}
                    style={[
                      styles.pill,
                      {
                        backgroundColor: active ? theme.pillActiveBg : theme.pillInactiveBg,
                        borderColor: active ? theme.pillActiveBorder : theme.pillInactiveBorder,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        { color: active ? theme.pillActiveText : theme.pillInactiveText },
                      ]}
                    >
                      {lang.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        {/* Secure Cookie Storage Card */}
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.cardTitle, { color: theme.textPrimary, textAlign: alignText }]}>
            {t.settings.cookiesTitle}
          </Text>

          <Text style={[styles.subLabel, { color: theme.textSecondary, textAlign: alignText }]}>
            {t.settings.igCookie}
          </Text>
          <TextInput
            value={igInput}
            onChangeText={setIgInput}
            placeholder="sessionid value..."
            placeholderTextColor={theme.textSecondary}
            secureTextEntry
            style={[
              styles.input,
              {
                backgroundColor: theme.pillInactiveBg,
                borderColor: theme.pillInactiveBorder,
                color: theme.textPrimary,
              },
            ]}
          />

          <Text style={[styles.subLabel, { color: theme.textSecondary, textAlign: alignText }]}>
            {t.settings.fbCookie}
          </Text>
          <TextInput
            value={fbInput}
            onChangeText={setFbInput}
            placeholder="c_user=...; xs=..."
            placeholderTextColor={theme.textSecondary}
            secureTextEntry
            style={[
              styles.input,
              {
                backgroundColor: theme.pillInactiveBg,
                borderColor: theme.pillInactiveBorder,
                color: theme.textPrimary,
              },
            ]}
          />

          <Pressable
            onPress={() => void handleSaveCookies()}
            style={[styles.primaryBtn, { backgroundColor: theme.primaryButtonBg }]}
          >
            <Text style={[styles.primaryBtnText, { color: theme.primaryButtonText }]}>
              {t.settings.saveCookies}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: 16, gap: 14, paddingBottom: 36 },
  title: { fontSize: 21, fontWeight: "700" },
  card: { borderRadius: 24, borderWidth: 1, padding: 16, gap: 10 },
  cardTitle: { fontSize: 15, fontWeight: "700", marginBottom: 4 },
  row: {
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  label: { fontSize: 13, fontWeight: "500" },
  value: { fontSize: 13, fontWeight: "700" },
  subLabel: { fontSize: 12, fontWeight: "600", marginTop: 4 },
  pillGroup: { flexWrap: "wrap", gap: 8 },
  pill: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 6 },
  pillText: { fontSize: 12, fontWeight: "600" },
  input: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13,
  },
  primaryBtn: {
    borderRadius: 999,
    paddingVertical: 11,
    alignItems: "center",
    marginTop: 6,
  },
  primaryBtnText: { fontSize: 13, fontWeight: "700" },
});
