import { useState, type ReactNode } from "react";
import { useAppSettings, type PageKey } from "../i18n";
import { useDownloads } from "../context/DownloadContext";
import {
  AdvancedIcon,
  AudioIcon,
  PlaylistsIcon,
  QueueIcon,
  SettingsIcon,
  SubtitlesIcon,
} from "./components/Icons";
import { SidebarDownloadsPanel } from "./components/SidebarDownloadsPanel";
import appIconLight from "../../assets/images/icon.png";
import appIconDark from "../../assets/images/icon-dark.png";
import sidebarIcon from "../../assets/icons/layout-sidebar.svg";
import sidebarFillIcon from "../../assets/icons/layout-sidebar-fill.svg";

type NavItem = {
  key: PageKey;
  icon: ReactNode;
};

const navItems: NavItem[] = [
  { key: "Queue", icon: <QueueIcon /> },
  { key: "Playlists", icon: <PlaylistsIcon /> },
  { key: "Audio Extract", icon: <AudioIcon /> },
  { key: "Subtitle & Metadata", icon: <SubtitlesIcon /> },
  { key: "Advanced Option", icon: <AdvancedIcon /> },
  { key: "Settings", icon: <SettingsIcon /> },
];

type SidebarProps = {
  activePage?: PageKey;
  onSelectPage?: (page: PageKey) => void;
};

const Sidebar = ({ activePage = "Queue", onSelectPage }: SidebarProps) => {
  const [isHidden, setIsHidden] = useState<boolean>(true);
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const { direction, t } = useAppSettings();
  const { runningDownloads, cancelDownload } = useDownloads();

  const isExpanded = !isHidden || isHovered;
  const isRtl = direction === "rtl";
  const activeCount = runningDownloads.length;

  return (
    <>
      {/* Desktop Sidebar */}
      <div
        className={`hidden md:block h-dvh shrink-0 transition-[width] duration-300 ease-out ${
          isHidden ? "w-16" : "w-60"
        }`}
      >
      <aside
        onMouseLeave={() => setIsHovered(false)}
        className={`${
          isHidden
            ? `fixed top-0 z-30 ${isRtl ? "right-0" : "left-0"}`
            : "relative z-30"
        } flex flex-col text-start bg-white/75 dark:bg-slate-800/75 p-[11px] backdrop-blur-md ${
          isRtl ? "rounded-l-3xl" : "rounded-r-3xl"
        } h-dvh gap-2.5 border border-black/10 dark:border-slate-700/70 transition-[width,box-shadow,background-color] duration-300 ease-out overflow-hidden ${
          isExpanded ? "w-60" : "w-16"
        } ${isHidden && isHovered ? "shadow-2xl" : ""}`}
      >
        <div className="w-full flex flex-row h-10 items-center justify-between shrink-0">
          <div className="flex items-center min-w-0">
            <div
              onMouseEnter={() => {
                if (isHidden) setIsHovered(true);
              }}
              className="w-10 h-10 shrink-0 flex items-center justify-center cursor-pointer"
            >
              <img
                className={`aspect-square object-contain transition-[width,height] duration-200 dark:hidden ${
                  isExpanded ? "w-7 h-7" : "w-8 h-8"
                }`}
                src={appIconLight}
                alt="Hameli icon"
              />
              <img
                className={`aspect-square object-contain transition-[width,height] duration-200 hidden dark:block ${
                  isExpanded ? "w-7 h-7" : "w-8 h-8"
                }`}
                src={appIconDark}
                alt="Hameli icon"
              />
            </div>
            <p
              className={`ms-2 font-medium whitespace-nowrap transition-opacity duration-200 ${
                isExpanded ? "opacity-100" : "opacity-0 pointer-events-none"
              }`}
            >
              {t.appName}
            </p>
          </div>

          <button
            type="button"
            aria-label={isHidden ? t.sidebar.pin : t.sidebar.hide}
            onClick={() => {
              setIsHovered(false);
              setIsHidden((prev) => !prev);
            }}
            className={`p-2.5 relative group rounded-full border border-transparent hover:bg-white hover:border-black/10 dark:hover:bg-slate-800 dark:hover:border-white/10 w-10 h-10 flex justify-center items-center cursor-pointer transition-all duration-200 shrink-0 ${
              isExpanded
                ? "opacity-100 pointer-events-auto"
                : "opacity-0 pointer-events-none"
            }`}
          >
            <img
              src={isHidden ? sidebarIcon : sidebarFillIcon}
              alt="sidebar icon"
              className="w-5 h-5 object-contain dark:invert"
            />
            <span className="pointer-events-none absolute top-full left-1/2 z-50 mt-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 dark:bg-[#090D14] dark:border dark:border-[#1E293B] px-2.5 py-1 text-xs text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100">
              {isHidden ? t.sidebar.pin : t.sidebar.hide}
            </span>
          </button>
        </div>

        <nav className="flex flex-col gap-2">
          {navItems.map((item) => {
            const isActive = activePage === item.key;
            const label = t.nav[item.key];
            const showDownloadBadge = item.key === "Queue" && activeCount > 0;

            return (
              <button
                key={item.key}
                type="button"
                aria-label={label}
                onClick={() => onSelectPage?.(item.key)}
                className={`relative w-full h-10 flex items-center rounded-full transition-colors duration-200 border cursor-pointer shrink-0 ${
                  isExpanded ? "pe-3" : "p-0"
                } ${
                  isActive
                    ? "bg-slate-200/70 border-slate-300/60 text-slate-900 dark:bg-slate-400/15 dark:border-slate-400/25 dark:text-[#F8FAFC]"
                    : "border-transparent text-slate-700 hover:bg-slate-200/40 hover:border-slate-300/40 dark:text-slate-300 dark:hover:bg-slate-700/50 dark:hover:text-[#F8FAFC]"
                }`}
              >
                <span className="relative w-[38px] h-[38px] shrink-0 flex items-center justify-center">
                  {item.icon}
                  {showDownloadBadge && !isExpanded && (
                    <span className="absolute top-0.5 end-0.5 min-w-4 h-4 px-1 rounded-full bg-slate-700 dark:bg-slate-200 text-[9px] font-bold text-white dark:text-slate-900 flex items-center justify-center shadow-xs">
                      {activeCount}
                    </span>
                  )}
                </span>

                <span
                  className={`flex-1 ms-1 text-start whitespace-nowrap truncate transition-opacity duration-200 ${
                    isExpanded ? "opacity-100" : "opacity-0 pointer-events-none"
                  }`}
                >
                  {label}
                </span>

                {showDownloadBadge && isExpanded && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-700/10 border border-slate-700/20 dark:bg-slate-700/25 dark:border-slate-600/40 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:text-slate-200 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-600 dark:bg-slate-300 animate-pulse" />
                    {activeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <SidebarDownloadsPanel
          downloads={runningDownloads}
          isExpanded={isExpanded}
          onOpenQueue={() => onSelectPage?.("Queue")}
          onCancel={(id) => {
            void cancelDownload(id);
          }}
        />
      </aside>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="flex md:hidden fixed bottom-3 inset-x-3 z-40 rounded-full bg-white/80 dark:bg-slate-800/85 backdrop-blur-md border border-black/10 dark:border-slate-700/70 px-2 py-1.5 items-center justify-around shadow-xl">
        {navItems.map((item) => {
          const isActive = activePage === item.key;
          const label = t.nav[item.key];
          const showDownloadBadge = item.key === "Queue" && activeCount > 0;
          return (
            <button
              key={item.key}
              type="button"
              aria-label={label}
              onClick={() => onSelectPage?.(item.key)}
              className={`relative w-10 h-10 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
                isActive
                  ? "bg-slate-200/80 border-slate-300/70 text-slate-900 dark:bg-slate-400/15 dark:border-slate-400/25 dark:text-[#F8FAFC]"
                  : "border-transparent text-slate-600 dark:text-slate-300"
              }`}
            >
              {item.icon}
              {showDownloadBadge && (
                <span className="absolute top-0.5 end-0.5 min-w-4 h-4 px-1 rounded-full bg-slate-800 dark:bg-slate-200 text-[9px] font-bold text-white dark:text-slate-900 flex items-center justify-center">
                  {activeCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </>
  );
};

export default Sidebar;
