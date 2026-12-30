import React, { useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Sharing from "expo-sharing";
import * as MediaLibrary from "expo-media-library";
import * as FileSystem from "expo-file-system";
import { useHameliUi } from "../../src/hooks/useTheme";
import { useAppStore } from "../../src/store/useAppStore";

function formatMbPerSec(bytesPerSec: number): string {
  if (!bytesPerSec || bytesPerSec <= 0) return "0.0 MB/s";
  return `${(bytesPerSec / (1024 * 1024)).toFixed(2)} MB/s`;
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function DownloadsScreen() {
  const { theme, t, isRtl } = useHameliUi();
  const [tab, setTab] = useState<"active" | "completed">("active");
  const {
    tasks,
    probingFile,
    cancelTask,
    removeTask,
    probeCompletedTask,
    closeProbeModal,
  } = useAppStore();

  const activeTasks = tasks.filter(
    (item) =>
      item.state === "Queued" ||
      item.state === "Downloading" ||
      item.state === "Remuxing" ||
      item.state === "Converting" ||
      item.state === "Probing",
  );
  const completedTasks = tasks.filter(
    (item) =>
      item.state === "Completed" || item.state === "Failed" || item.state === "Cancelled",
  );

  const rowDir = isRtl ? "row-reverse" : "row";
  const alignText = isRtl ? "right" : "left";

  const handleShare = async (filePath?: string) => {
    if (!filePath) return;
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(filePath);
    }
  };

  const handleSaveToGallery = async (filePath?: string) => {
    if (!filePath) return;
    const perm = await MediaLibrary.requestPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission required", "Media library permission is required.");
      return;
    }
    await MediaLibrary.saveToLibraryAsync(filePath);
    Alert.alert("Saved", "Media saved to device gallery.");
  };

  const handleDelete = async (taskId: string, filePath?: string) => {
    if (filePath) {
      await FileSystem.deleteAsync(filePath, { idempotent: true }).catch(() => {});
    }
    removeTask(taskId);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.canvas }]} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={[styles.header, { flexDirection: rowDir }]}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>{t.downloads.title}</Text>

          {/* Desktop-matched Segmented Pill Tabs */}
          <View
            style={[
              styles.segmented,
              { backgroundColor: theme.card, borderColor: theme.border, flexDirection: rowDir },
            ]}
          >
            <Pressable
              onPress={() => setTab("active")}
              style={[
                styles.segBtn,
                tab === "active" && { backgroundColor: theme.primaryButtonBg },
              ]}
            >
              <Text
                style={[
                  styles.segText,
                  {
                    color:
                      tab === "active" ? theme.primaryButtonText : theme.textSecondary,
                  },
                ]}
              >
                {t.downloads.activeTab} ({activeTasks.length})
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setTab("completed")}
              style={[
                styles.segBtn,
                tab === "completed" && { backgroundColor: theme.primaryButtonBg },
              ]}
            >
              <Text
                style={[
                  styles.segText,
                  {
                    color:
                      tab === "completed" ? theme.primaryButtonText : theme.textSecondary,
                  },
                ]}
              >
                {t.downloads.completedTab} ({completedTasks.length})
              </Text>
            </Pressable>
          </View>
        </View>

        {tab === "active" ? (
          activeTasks.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                {t.downloads.emptyActive}
              </Text>
            </View>
          ) : (
            activeTasks.map((item) => (
              <View
                key={item.taskId}
                style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
              >
                <View style={[styles.itemTop, { flexDirection: rowDir }]}>
                  <Text
                    numberOfLines={1}
                    style={[styles.itemTitle, { color: theme.textPrimary, textAlign: alignText }]}
                  >
                    {item.title}
                  </Text>
                  <View
                    style={[
                      styles.stageBadge,
                      { backgroundColor: theme.emeraldSoft },
                    ]}
                  >
                    <Text style={[styles.stageText, { color: theme.emerald }]}>
                      {t.downloads.stages[item.state]}
                    </Text>
                  </View>
                </View>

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

                <View style={[styles.itemMeta, { flexDirection: rowDir }]}>
                  <Text style={[styles.metaText, { color: theme.textSecondary }]}>
                    {item.progressPercent.toFixed(1)}% • {formatMbPerSec(item.speedBytesPerSec)}
                  </Text>
                  <Pressable
                    onPress={() => void cancelTask(item.taskId)}
                    style={[
                      styles.actionPill,
                      { backgroundColor: theme.dangerSoft, borderColor: theme.border },
                    ]}
                  >
                    <Text style={[styles.actionText, { color: theme.danger }]}>
                      {t.downloads.cancel}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))
          )
        ) : completedTasks.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
              {t.downloads.emptyCompleted}
            </Text>
          </View>
        ) : (
          completedTasks.map((item) => (
            <View
              key={item.taskId}
              style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
            >
              <View style={[styles.itemTop, { flexDirection: rowDir }]}>
                <Text
                  numberOfLines={1}
                  style={[styles.itemTitle, { color: theme.textPrimary, textAlign: alignText }]}
                >
                  {item.title}
                </Text>
                <View
                  style={[
                    styles.stageBadge,
                    {
                      backgroundColor:
                        item.state === "Completed" ? theme.emeraldSoft : theme.dangerSoft,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.stageText,
                      { color: item.state === "Completed" ? theme.emerald : theme.danger },
                    ]}
                  >
                    {t.downloads.stages[item.state]}
                  </Text>
                </View>
              </View>

              {item.errorMessage ? (
                <Text style={[styles.metaText, { color: theme.danger, textAlign: alignText }]}>
                  {item.errorMessage}
                </Text>
              ) : null}

              <View style={[styles.actionsRow, { flexDirection: rowDir }]}>
                {item.outputPath && (
                  <>
                    <Pressable
                      onPress={() => void handleShare(item.outputPath)}
                      style={[
                        styles.actionPill,
                        { backgroundColor: theme.pillInactiveBg, borderColor: theme.pillInactiveBorder },
                      ]}
                    >
                      <Text style={[styles.actionText, { color: theme.textPrimary }]}>
                        {t.downloads.share}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => void handleSaveToGallery(item.outputPath)}
                      style={[
                        styles.actionPill,
                        { backgroundColor: theme.pillInactiveBg, borderColor: theme.pillInactiveBorder },
                      ]}
                    >
                      <Text style={[styles.actionText, { color: theme.textPrimary }]}>
                        {t.downloads.saveGallery}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => void probeCompletedTask(item.outputPath!)}
                      style={[
                        styles.actionPill,
                        { backgroundColor: theme.pillActiveBg, borderColor: theme.pillActiveBorder },
                      ]}
                    >
                      <Text style={[styles.actionText, { color: theme.pillActiveText }]}>
                        {t.downloads.probeInfo}
                      </Text>
                    </Pressable>
                  </>
                )}
                <Pressable
                  onPress={() => void handleDelete(item.taskId, item.outputPath)}
                  style={[
                    styles.actionPill,
                    { backgroundColor: theme.dangerSoft, borderColor: theme.border },
                  ]}
                >
                  <Text style={[styles.actionText, { color: theme.danger }]}>
                    {t.downloads.delete}
                  </Text>
                </Pressable>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* FFprobe Media Inspector Modal */}
      <Modal
        visible={Boolean(probingFile)}
        transparent
        animationType="fade"
        onRequestClose={closeProbeModal}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.modalTitle, { color: theme.textPrimary, textAlign: alignText }]}>
              {t.downloads.probeModal.title}
            </Text>
            {probingFile && (
              <View style={styles.probeRows}>
                <ProbeRow label={t.downloads.probeModal.format} value={probingFile.formatName} theme={theme} isRtl={isRtl} />
                <ProbeRow label={t.downloads.probeModal.videoCodec} value={probingFile.videoCodec ?? "—"} theme={theme} isRtl={isRtl} />
                <ProbeRow label={t.downloads.probeModal.audioCodec} value={probingFile.audioCodec ?? "—"} theme={theme} isRtl={isRtl} />
                <ProbeRow
                  label={t.downloads.probeModal.resolution}
                  value={probingFile.width && probingFile.height ? `${probingFile.width}x${probingFile.height}` : "—"}
                  theme={theme}
                  isRtl={isRtl}
                />
                <ProbeRow
                  label={t.downloads.probeModal.bitrate}
                  value={probingFile.bitrateKbps ? `${probingFile.bitrateKbps} kbps` : "—"}
                  theme={theme}
                  isRtl={isRtl}
                />
                <ProbeRow label={t.downloads.probeModal.size} value={formatSize(probingFile.sizeBytes)} theme={theme} isRtl={isRtl} />
                <ProbeRow label={t.downloads.probeModal.streams} value={String(probingFile.streamCount)} theme={theme} isRtl={isRtl} />
              </View>
            )}
            <Pressable
              onPress={closeProbeModal}
              style={[styles.closeBtn, { backgroundColor: theme.primaryButtonBg }]}
            >
              <Text style={[styles.closeBtnText, { color: theme.primaryButtonText }]}>
                {t.downloads.probeModal.close}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function ProbeRow({
  label,
  value,
  theme,
  isRtl,
}: {
  label: string;
  value: string;
  theme: ReturnType<typeof useHameliUi>["theme"];
  isRtl: boolean;
}) {
  return (
    <View
      style={[
        styles.probeRow,
        { borderBottomColor: theme.divider, flexDirection: isRtl ? "row-reverse" : "row" },
      ]}
    >
      <Text style={{ fontSize: 12, color: theme.textSecondary }}>{label}</Text>
      <Text style={{ fontSize: 12, fontWeight: "700", color: theme.textPrimary }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  container: { padding: 16, gap: 14, paddingBottom: 32 },
  header: { alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 },
  title: { fontSize: 21, fontWeight: "700" },
  segmented: { borderRadius: 999, borderWidth: 1, padding: 4, gap: 4 },
  segBtn: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6 },
  segText: { fontSize: 12, fontWeight: "700" },
  emptyCard: { borderRadius: 24, borderWidth: 1, padding: 28, alignItems: "center" },
  emptyText: { fontSize: 13 },
  card: { borderRadius: 24, borderWidth: 1, padding: 16, gap: 10 },
  itemTop: { alignItems: "center", justifyContent: "space-between", gap: 8 },
  itemTitle: { fontSize: 14, fontWeight: "700", flex: 1 },
  stageBadge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  stageText: { fontSize: 11, fontWeight: "700" },
  progressTrack: { height: 7, borderRadius: 999, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 999 },
  itemMeta: { alignItems: "center", justifyContent: "space-between" },
  metaText: { fontSize: 12 },
  actionsRow: { flexWrap: "wrap", gap: 8, marginTop: 4 },
  actionPill: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6 },
  actionText: { fontSize: 11, fontWeight: "700" },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: { borderRadius: 24, borderWidth: 1, padding: 20, gap: 12 },
  modalTitle: { fontSize: 16, fontWeight: "700" },
  probeRows: { gap: 8 },
  probeRow: {
    justifyContent: "space-between",
    paddingBottom: 8,
    borderBottomWidth: 1,
  },
  closeBtn: { borderRadius: 999, paddingVertical: 11, alignItems: "center", marginTop: 6 },
  closeBtnText: { fontSize: 13, fontWeight: "700" },
});
