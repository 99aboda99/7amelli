import { useState, type ReactNode } from "react";
import { useAppSettings, type PageKey } from "../i18n";
import { useDownloads } from "../context/DownloadContext";
import appIcon from "../../assets/images/icon.png";
import sidebarIcon from "../../assets/icons/layout-sidebar.svg";
import sidebarFillIcon from "../../assets/icons/layout-sidebar-fill.svg";

type NavItem = {
  key: PageKey;
  icon: ReactNode;
};

const iconProps = {
  className: "w-5 h-5 shrink-0",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const navItems: NavItem[] = [
  {
    key: "Queue",
    icon: (
      <svg {...iconProps}>
        <path d="M12 3v12m0 0l-4-4m4 4l4-4" />
        <path d="M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
      </svg>
    ),
  },
  {
    key: "Playlists",
    icon: (
      <svg {...iconProps}>
        <path d="M4 6h16M4 12h16M4 18h10" />
      </svg>
    ),
  },
  {
    key: "Audio Extract",
    icon: (
      <svg {...iconProps}>
        <path d="M9 18V5l12-2v13" />
        <circle cx="6" cy="18" r="3" />
        <circle cx="18" cy="16" r="3" />
      </svg>
    ),
  },
  {
    key: "Subtitle & Metadata",
    icon: (
      <svg {...iconProps}>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M7 13h4m2 0h4M7 16h6" />
      </svg>
    ),
  },
  {
    key: "Advanced Option",
    icon: (
      <svg {...iconProps}>
        <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" />
      </svg>
    ),
  },
  {
    key: "Settings",
    icon: (
      <svg {...iconProps}>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
      </svg>
    ),
  },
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
    <div
      className={`h-dvh shrink-0 transition-[width] duration-300 ease-out ${
        isHidden ? "w-16" : "w-60"
      }`}
    >
      <aside
        onMouseLeave={() => setIsHovered(false)}
        className={`${
          isHidden
            ? `fixed top-0 z-30 ${isRtl ? "right-0" : "left-0"}`
            : "relative z-30"
        } flex flex-col text-start bg-slate-50/65 dark:bg-[rgba(15,23,42,0.78)] p-3 backdrop-blur-md ${
          isRtl ? "rounded-l-3xl" : "rounded-r-3xl"
        } h-dvh gap-2.5 border border-black/10 dark:border-[#1E293B] transition-[width,box-shadow,background-color] duration-300 ease-out overflow-hidden ${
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
                className={`aspect-square object-contain transition-[width,height] duration-200 ${
                  isExpanded ? "w-7 h-7" : "w-8 h-8"
                }`}
                src={appIcon}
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
                className={`relative w-full h-10 px-2.5 gap-3 flex items-center rounded-full transition-colors duration-200 border cursor-pointer shrink-0 ${
                  isActive
                    ? "bg-white border-black/10 text-slate-900 shadow-xs dark:bg-[#10B981]/15 dark:border-[#10B981]/30 dark:text-[#10B981]"
                    : "border-transparent text-slate-700 hover:bg-white hover:border-black/10 dark:text-[#94A3B8] dark:hover:bg-[#1E293B]/60 dark:hover:text-[#F8FAFC]"
                }`}
              >
                <span className="relative shrink-0">
                  {item.icon}
                  {showDownloadBadge && !isExpanded && (
                    <span className="absolute -top-1.5 -end-1.5 min-w-4 h-4 px-1 rounded-full bg-emerald-500 text-[9px] font-bold text-white flex items-center justify-center shadow-xs">
                      {activeCount}
                    </span>
                  )}
                </span>

                <span
                  className={`flex-1 text-start whitespace-nowrap truncate transition-opacity duration-200 ${
                    isExpanded ? "opacity-100" : "opacity-0 pointer-events-none"
                  }`}
                >
                  {label}
                </span>

                {showDownloadBadge && isExpanded && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    {activeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Active Downloads Panel in Sidebar */}
        {activeCount > 0 && (
          <div className="mt-auto pt-2 border-t border-black/5 dark:border-[#1E293B] flex flex-col gap-2 overflow-y-auto">
            {isExpanded ? (
              runningDownloads.slice(0, 4).map((dl) => (
                <div
                  key={dl.id}
                  onClick={() => onSelectPage?.("Queue")}
                  className="rounded-2xl bg-white/75 dark:bg-[#0F172A]/90 border border-black/10 dark:border-[#1E293B] p-2.5 flex flex-col gap-1.5 cursor-pointer hover:bg-white dark:hover:bg-[#1E293B]/70 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-medium text-slate-800 dark:text-[#F8FAFC] truncate">
                      {dl.title}
                    </p>
                    <button
                      type="button"
                      aria-label="Cancel download"
                      onClick={(e) => {
                        e.stopPropagation();
                        void cancelDownload(dl.id);
                      }}
                      className="text-[10px] text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-200/80 dark:bg-[#1E293B] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${dl.percent}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-[#94A3B8]">
                    <span>
                      {dl.status === "queued"
                        ? "Queued"
                        : dl.status === "paused"
                          ? t.queue.paused
                          : `${dl.percent}%`}
                    </span>
                    <span dir="ltr">{dl.speed}</span>
                  </div>
                </div>
              ))
            ) : (
              <button
                type="button"
                onClick={() => onSelectPage?.("Queue")}
                title={`${activeCount} active download(s)`}
                className="w-10 h-10 mx-auto rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 cursor-pointer"
              >
                {runningDownloads[0]?.percent ?? 0}%
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
};

export default Sidebar;
