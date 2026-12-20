import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import Sidebar from "./Sidebar";
import Queue from "./UI/Queue";
import Playlists from "./UI/Playlists";
import AudioExtract from "./UI/AudioExtract";
import SubtitleMetadata from "./UI/SubtitleMetadata";
import AdvancedOption from "./UI/AdvancedOption";
import Settings from "./UI/Settings";
import { AppSettingsProvider, useAppSettings, type PageKey } from "./i18n";

declare global {
  interface Window {
    versions: {
      node: () => string;
      chrome: () => string;
      electron: () => string;
      ping: () => Promise<string>;
    };
  }
}

function App() {
  const [activePage, setActivePage] = useState<PageKey>("Queue");
  const { direction } = useAppSettings();

  return (
    <div
      dir={direction}
      className="flex h-dvh w-full overflow-hidden bg-gradient-to-br from-slate-100 via-sky-50/70 to-slate-200 text-slate-800 dark:bg-[#0B0F17] dark:bg-[radial-gradient(ellipse_at_top_right,_#111827_0%,_#0B0F17_55%,_#090D14_100%)] dark:text-[#F8FAFC] transition-colors duration-300"
    >
      <Sidebar activePage={activePage} onSelectPage={setActivePage} />

      <main className="flex-1 h-dvh overflow-y-auto p-6 flex flex-col gap-5">
        {activePage === "Queue" && <Queue />}
        {activePage === "Playlists" && <Playlists />}
        {activePage === "Audio Extract" && <AudioExtract />}
        {activePage === "Subtitle & Metadata" && <SubtitleMetadata />}
        {activePage === "Advanced Option" && <AdvancedOption />}
        {activePage === "Settings" && <Settings />}
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppSettingsProvider>
      <App />
    </AppSettingsProvider>
  </StrictMode>,
);
