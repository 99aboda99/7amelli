import React from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import { useHameliUi } from "../../src/hooks/useTheme";
import { useAppStore, type QualityPreset } from "../../src/store/useAppStore";
import type { OutputContainer, PlatformKind } from "rust-dl-native";

const APP_ICON_LIGHT = require("../../assets/icon-light.png");
const APP_ICON_DARK = require("../../assets/icon-dark.png");

const QUALITY_PRESETS: QualityPreset[] = ["Best", "1080p", "720p", "480p", "360p"];

const PLATFORM_LABELS: Record<PlatformKind, string> = {
  YouTube: "YouTube",
  TikTok: "TikTok",
  Instagram: "Instagram",
  Facebook: "Facebook",
  TwitterX: "X / Twitter",
  Direct: "Direct",
  Hls: "HLS",
  Unknown: "",
};

function formatDuration(sec?: number): string {
  if (!sec || !Number.isFinite(sec)) return "--:--";
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const rem = Math.floor(sec % 60);
  const pad = (n: number) => String(n).padStart(2, "0");
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(rem)}` : `${pad(mins)}:${pad(rem)}`;
}

export default function HomeScreen() {
  const { theme, t, isRtl } = useHameliUi();
  const {
    inputUrl,
    detectedPlatform,
    inspecting,
    inspectedMedia,
    selectedFormatId,
    selectedContainer,
    embedMetadataAndCover,
    statusMessage,
    defaultQuality,
    tasks,
    setInputUrl,
    setDefaultQuality,
    setSelectedFormatId,
    setSelectedContainer,
    setEmbedMetadataAndCover,
    inspectCurrentUrl,
    enqueueCurrentMedia,
  } = useAppStore();

  const activeTasks = tasks.filter(
    (item) =>
      item.state === "Queued" ||
      item.state === "Downloading" ||
      item.state === "Remuxing" ||
      item.state === "Converting" ||
      item.state === "Probing",
  );

  const handlePaste = async () => {
    const clip = (await Clipboard.getStringAsync()).trim();
    if (clip) {
      setInputUrl(clip);
      if (/^https?:\/\//i.test(clip)) {
        void inspectCurrentUrl(clip);
      }
    }
  };

  const rowDir = isRtl ? "row-reverse" : "row";
  const alignText = isRtl ? "right" : "left";

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.canvas }]} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {/* Desktop-matched Header + Live Status Pill */}
        <View style={[styles.header, { flexDirection: rowDir }]}>
          <View style={[styles.brandRow, { flexDirection: rowDir }]}>
            <Image
              source={theme.isDark ? APP_ICON_DARK : APP_ICON_LIGHT}
              style={styles.brandLogo}
            />
            <Text style={[styles.title, { color: theme.textPrimary }]}>{t.home.title}</Text>
          </View>
          <View
            style={[
              styles.statusPill,
              { backgroundColor: theme.card, borderColor: theme.border, flexDirection: rowDir },
            ]}
          >
            <View
              style={[
                styles.statusDot,
                {
                  backgroundColor:
                    activeTasks.length > 0 ? theme.emerald : theme.textSecondary,
                },
              ]}
            />
            <Text style={[styles.statusText, { color: theme.textSecondary }]}>
              {activeTasks.length > 0
                ? `${t.home.downloadingCount} (${activeTasks.length})`
                : t.home.ready}
            </Text>
          </View>
        </View>

        {/* Desktop-matched Pill URL Bar */}
        <View
          style={[
            styles.urlCard,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <TextInput
            value={inputUrl}
            onChangeText={setInputUrl}
            onSubmitEditing={() => void inspectCurrentUrl()}
            placeholder={t.home.urlPlaceholder}
            placeholderTextColor={theme.textSecondary}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            style={[styles.urlInput, { color: theme.textPrimary }]}
          />

          <View style={[styles.urlActions, { flexDirection: rowDir }]}>
            {detectedPlatform !== "Unknown" && (
              <View
                style={[
                  styles.platformBadge,
                  { backgroundColor: theme.pillActiveBg, borderColor: theme.pillActiveBorder },
                ]}
              >
                <Text style={[styles.platformBadgeText, { color: theme.pillActiveText }]}>
                  {PLATFORM_LABELS[detectedPlatform]}
                </Text>
              </View>
            )}

            <View style={{ flex: 1 }} />

            <Pressable
              onPress={handlePaste}
              style={[
                styles.secondaryPillBtn,
                { backgroundColor: theme.pillInactiveBg, borderColor: theme.pillInactiveBorder },
              ]}
            >
              <Text style={[styles.secondaryPillText, { color: theme.textPrimary }]}>
                {t.home.paste}
              </Text>
            </Pressable>

            <Pressable
              disabled={inspecting}
              onPress={() => void inspectCurrentUrl()}
              style={[
                styles.primaryPillBtn,
                { backgroundColor: theme.primaryButtonBg, opacity: inspecting ? 0.65 : 1 },
              ]}
            >
              {inspecting ? (
                <ActivityIndicator size="small" color={theme.primaryButtonText} />
              ) : (
                <Text style={[styles.primaryPillText, { color: theme.primaryButtonText }]}>
                  {t.home.search}
                </Text>
              )}
            </Pressable>
          </View>
        </View>

        {statusMessage && (
          <View
            style={[
              styles.errorBanner,
              { backgroundColor: theme.dangerSoft, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.errorText, { color: theme.danger, textAlign: alignText }]}>
              {statusMessage}
            </Text>
          </View>
        )}

        {/* Desktop-matched Quality & Format Pill Selectors */}
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.sectionLabel, { color: theme.textSecondary, textAlign: alignText }]}>
            {t.home.quality}
          </Text>
          <View style={[styles.pillGroup, { flexDirection: rowDir }]}>
            {QUALITY_PRESETS.map((q) => {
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
                    {q === "Best" ? t.home.best : q}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text
            style={[
              styles.sectionLabel,
              { color: theme.textSecondary, textAlign: alignText, marginTop: 12 },
            ]}
          >
            {t.home.format}
          </Text>
          <View style={[styles.pillGroup, { flexDirection: rowDir }]}>
            {(
              [
                { id: "Mp4", label: t.home.fastMp4 },
                { id: "Mkv", label: t.home.mkv },
                { id: "Mp3", label: t.home.mp3 },
              ] as { id: OutputContainer; label: string }[]
            ).map((opt) => {
              const active = selectedContainer === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => setSelectedContainer(opt.id)}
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
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View
            style={[
              styles.toggleRow,
              { borderTopColor: theme.divider, flexDirection: rowDir },
            ]}
          >
            <Text style={[styles.toggleLabel, { color: theme.textPrimary }]}>
              {t.home.embedMeta}
            </Text>
            <Switch
              value={embedMetadataAndCover}
              onValueChange={setEmbedMetadataAndCover}
              trackColor={{ false: theme.divider, true: theme.emerald }}
              thumbColor="#F8FAFC"
            />
          </View>
        </View>

        {/* Inspected Media Preview Card (matches Desktop Queue Preview Card) */}
        {inspectedMedia && (
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
            {inspectedMedia.thumbnailUrl ? (
              <Image
                source={{ uri: inspectedMedia.thumbnailUrl }}
                style={[styles.thumbnail, { borderColor: theme.divider }]}
              />
            ) : null}

            <Text
              numberOfLines={2}
              style={[styles.mediaTitle, { color: theme.textPrimary, textAlign: alignText }]}
            >
              {inspectedMedia.title}
            </Text>

            <View style={[styles.metaBadges, { flexDirection: rowDir }]}>
              <View
                style={[
                  styles.metaPill,
                  { backgroundColor: theme.pillInactiveBg, borderColor: theme.pillInactiveBorder },
                ]}
              >
                <Text style={[styles.metaPillText, { color: theme.textSecondary }]}>
                  {t.home.duration}: {formatDuration(inspectedMedia.durationSeconds)}
                </Text>
              </View>
              {inspectedMedia.uploader && (
                <View
                  style={[
                    styles.metaPill,
                    { backgroundColor: theme.pillInactiveBg, borderColor: theme.pillInactiveBorder },
                  ]}
                >
                  <Text style={[styles.metaPillText, { color: theme.textSecondary }]}>
                    {inspectedMedia.uploader}
                  </Text>
                </View>
              )}
              <View
                style={[
                  styles.metaPill,
                  { backgroundColor: theme.pillInactiveBg, borderColor: theme.pillInactiveBorder },
                ]}
              >
                <Text style={[styles.metaPillText, { color: theme.textSecondary }]}>
                  {inspectedMedia.extractorSource}
                </Text>
              </View>
            </View>

            {/* Stream selector pills from Rust Extractor */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
              <View style={styles.formatRow}>
                {inspectedMedia.formats.slice(0, 8).map((fmt) => {
                  const selected = selectedFormatId === fmt.formatId;
                  return (
                    <Pressable
                      key={fmt.formatId}
                      onPress={() => setSelectedFormatId(fmt.formatId)}
                      style={[
                        styles.pill,
                        {
                          backgroundColor: selected ? theme.pillActiveBg : theme.pillInactiveBg,
                          borderColor: selected ? theme.pillActiveBorder : theme.pillInactiveBorder,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          { color: selected ? theme.pillActiveText : theme.pillInactiveText },
                        ]}
                      >
                        {fmt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            <Pressable
              onPress={() => void enqueueCurrentMedia()}
              style={[
                styles.downloadCta,
                { backgroundColor: theme.primaryButtonBg, flexDirection: rowDir },
              ]}
            >
              <Ionicons name="download-outline" size={18} color={theme.primaryButtonText} />
              <Text style={[styles.primaryPillText, { color: theme.primaryButtonText }]}>
                {t.home.download}
              </Text>
            </Pressable>
          </View>
        )}

        {/* Active Transfers Summary Card */}
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={[styles.cardHeader, { flexDirection: rowDir }]}>
            <Text style={[styles.cardTitle, { color: theme.textPrimary }]}>
              {t.home.activePreview}
            </Text>
            <Text style={[styles.countText, { color: theme.textSecondary }]}>
              {activeTasks.length}
            </Text>
          </View>

          {activeTasks.length === 0 ? (
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
              {t.home.noActive}
            </Text>
          ) : (
            activeTasks.slice(0, 3).map((item) => (
              <View
                key={item.taskId}
                style={[
                  styles.miniTransfer,
                  { backgroundColor: theme.cardSubtle, borderColor: theme.divider },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[styles.miniTitle, { color: theme.textPrimary, textAlign: alignText }]}
                >
                  {item.title}
                </Text>
                <View style={[styles.progressTrack, { backgroundColor: theme.divider }]}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${Math.min(100, Math.max(0, item.progressPercent))}%`,
                        backgroundColor: theme.textPrimary,
                      },
                    ]}
                  />
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: 16, gap: 14, paddingBottom: 32 },
  header: { alignItems: "center", justifyContent: "space-between" },
  brandRow: { alignItems: "center", gap: 10 },
  brandLogo: { width: 32, height: 32, borderRadius: 8 },
  title: { fontSize: 21, fontWeight: "700", letterSpacing: -0.3 },
  statusPill: {
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusDot: { width: 8, height: 8, borderRadius: 999 },
  statusText: { fontSize: 12, fontWeight: "600" },
  urlCard: { borderRadius: 24, borderWidth: 1, padding: 12, gap: 10 },
  urlInput: { fontSize: 14, paddingHorizontal: 8, paddingVertical: 6 },
  urlActions: { alignItems: "center", gap: 8 },
  platformBadge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  platformBadgeText: { fontSize: 11, fontWeight: "600" },
  secondaryPillBtn: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  secondaryPillText: { fontSize: 12, fontWeight: "600" },
  primaryPillBtn: {
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 8,
    minWidth: 76,
    alignItems: "center",
  },
  primaryPillText: { fontSize: 13, fontWeight: "700" },
  errorBanner: { borderRadius: 16, borderWidth: 1, padding: 12 },
  errorText: { fontSize: 12, fontWeight: "500" },
  card: { borderRadius: 24, borderWidth: 1, padding: 16 },
  sectionLabel: { fontSize: 12, fontWeight: "600", marginBottom: 8 },
  pillGroup: { flexWrap: "wrap", gap: 8 },
  pill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  pillText: { fontSize: 12, fontWeight: "600" },
  toggleRow: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    alignItems: "center",
    justifyContent: "space-between",
  },
  toggleLabel: { fontSize: 13, fontWeight: "500" },
  thumbnail: {
    width: "100%",
    height: 170,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 12,
  },
  mediaTitle: { fontSize: 15, fontWeight: "700" },
  metaBadges: { flexWrap: "wrap", gap: 6, marginTop: 8 },
  metaPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  metaPillText: { fontSize: 11, fontWeight: "500" },
  formatRow: { flexDirection: "row", gap: 8 },
  downloadCta: {
    marginTop: 14,
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  cardHeader: { alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  cardTitle: { fontSize: 14, fontWeight: "700" },
  countText: { fontSize: 12, fontWeight: "600" },
  emptyText: { fontSize: 12, textAlign: "center", paddingVertical: 10 },
  miniTransfer: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    marginTop: 8,
    gap: 8,
  },
  miniTitle: { fontSize: 12, fontWeight: "600" },
  progressTrack: { height: 6, borderRadius: 999, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 999 },
});
