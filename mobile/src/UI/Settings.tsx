import { useEffect, useState } from "react";
import { useAppSettings } from "../i18n";
import type { BinariesStatus, BinariesVersions } from "../global";
import GeneralSettings from "./Settings/GeneralSettings";
import PathsSettings from "./Settings/PathsSettings";
import UpdatesSettings from "./Settings/UpdatesSettings";
import { getServerUrl, setServerUrl } from "../services/mobileBridge";

type SettingsTab = "general" | "paths" | "updates";

const OUTPUT_DIR_KEY = "hamali.outputDir";
const DEFAULT_OUTPUT_DIR = "Downloads/Hameli";

const getStoredOutputDir = () => {
  const saved = localStorage.getItem(OUTPUT_DIR_KEY) ?? "";
  if (!saved.trim() || /^C:[\\/]+Users[\\/]+Downloads/i.test(saved.trim())) {
    localStorage.setItem(OUTPUT_DIR_KEY, DEFAULT_OUTPUT_DIR);
    return DEFAULT_OUTPUT_DIR;
  }
  return saved;
};

const Settings = () => {
  const { setLanguage, setDirection, setTheme, t } = useAppSettings();

  const [activeTab, setActiveTab] = useState<SettingsTab>("general");
  const [closeBehavior, setCloseBehavior] = useState<"tray" | "quit">("tray");
  const [autoUpdate, setAutoUpdate] = useState(true);
  const [linkPolicy, setLinkPolicy] = useState<"auto" | "manual">("auto");

  const [outputDir, setOutputDir] = useState<string>(getStoredOutputDir);
  const [serverUrl, setServerUrlState] = useState<string>(getServerUrl);
  const [binaries, setBinaries] = useState<BinariesStatus | null>(null);
  const [versions, setVersions] = useState<BinariesVersions | null>(null);
  const [checkingVersions, setCheckingVersions] = useState(false);

  const loadBinaries = async () => {
    try {
      const status = await window.hamali.checkBinaries();
      setBinaries(status);
    } catch {
      // Ignore if not running in Electron
    }
  };

  const handleCheckVersions = async () => {
    setCheckingVersions(true);
    try {
      const [status, result] = await Promise.all([
        window.hamali.checkBinaries(),
        window.hamali.getVersions(),
      ]);
      setBinaries(status);
      setVersions(result);
    } catch (error) {
      console.log("Failed to fetch versions: " + error);
    } finally {
      setCheckingVersions(false);
    }
  };

  const handlePickFolder = async () => {
    const folder = await window.hamali.pickFolder();
    if (folder) {
      setOutputDir(folder);
    }
  };

  const handleSaveServerUrl = async (rawUrl: string): Promise<string> => {
    const normalized = setServerUrl(rawUrl);
    setServerUrlState(normalized);
    await handleCheckVersions();
    return normalized;
  };

  const handleClearServerUrl = async (): Promise<void> => {
    setServerUrl("");
    setServerUrlState("");
    await handleCheckVersions();
  };

  const resetDefaults = () => {
    setLanguage("en");
    setDirection("ltr");
    setTheme("Auto");
    setCloseBehavior("tray");
    setOutputDir(DEFAULT_OUTPUT_DIR);
    setAutoUpdate(true);
    setLinkPolicy("auto");
  };

  useEffect(() => {
    localStorage.setItem(OUTPUT_DIR_KEY, outputDir);
  }, [outputDir]);

  useEffect(() => {
    loadBinaries();
  }, []);

  const tabs: { id: SettingsTab; label: string }[] = [
    { id: "general", label: t.settings.tabs.general },
    { id: "paths", label: t.settings.tabs.paths },
    { id: "updates", label: t.settings.tabs.updates },
  ];

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
          {t.settings.title}
        </h1>

        <div className="flex flex-wrap items-center gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium border backdrop-blur-xs transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? "bg-slate-900 border-slate-900 text-white dark:bg-[#F1F5F9] dark:border-[#F1F5F9] dark:text-[#0F172A]"
                  : "bg-slate-50/65 border-black/10 text-slate-600 hover:bg-white dark:bg-[#0F172A] dark:border-[#1E293B] dark:text-[#94A3B8] dark:hover:bg-[#1E293B]/60"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      {activeTab === "general" && (
        <GeneralSettings
          closeBehavior={closeBehavior}
          onChangeCloseBehavior={setCloseBehavior}
        />
      )}

      {activeTab === "paths" && (
        <PathsSettings
          outputDir={outputDir}
          serverUrl={serverUrl}
          binaries={binaries}
          versions={versions}
          checkingVersions={checkingVersions}
          onPickFolder={handlePickFolder}
          onCheckVersions={handleCheckVersions}
          onSaveServerUrl={handleSaveServerUrl}
          onClearServerUrl={handleClearServerUrl}
        />
      )}

      {activeTab === "updates" && (
        <UpdatesSettings
          autoUpdate={autoUpdate}
          linkPolicy={linkPolicy}
          onToggleAutoUpdate={() => setAutoUpdate((v) => !v)}
          onChangeLinkPolicy={setLinkPolicy}
          onResetDefaults={resetDefaults}
        />
      )}
    </>
  );
};

export default Settings;
