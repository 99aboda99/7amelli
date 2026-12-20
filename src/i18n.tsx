import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type Language = "en" | "ar";
export type Direction = "ltr" | "rtl";
export type ThemeMode = "Light" | "Dark" | "Auto";
export type ResolvedTheme = "light" | "dark";

export type PageKey =
  | "Queue"
  | "Playlists"
  | "Audio Extract"
  | "Subtitle & Metadata"
  | "Advanced Option"
  | "Settings";

const translations = {
  en: {
    appName: "Hameli",
    nav: {
      Queue: "Queue",
      Playlists: "Playlists",
      "Audio Extract": "Audio Extract",
      "Subtitle & Metadata": "Subtitle & Metadata",
      "Advanced Option": "Advanced Option",
      Settings: "Settings",
    } as Record<PageKey, string>,
    sidebar: {
      pin: "pin sidebar",
      hide: "hide sidebar",
    },
    queue: {
      title: "Quick Download",
      subtitle: "Paste a link, inspect video info, and download in one click",
      ready: "Ready",
      downloading: "Downloading",
      paused: "Paused",
      paste: "Paste",
      inspect: "Inspect Link",
      download: "Download",
      best: "Best",
      saveTo: "Save to",
      thumbnail: "Thumbnail",
      duration: "Duration",
      hide: "Hide",
      activeTransfer: "Active Transfer",
      downloadingVideo: "Downloading video...",
      speed: "Speed",
      eta: "ETA",
      pause: "Pause",
      resume: "Resume",
      cancel: "Cancel",
      openFolder: "Open Folder",
      sessionHistory: "Session History",
      lastOps: "Last {n} operations",
      completed: "Completed",
      failed: "Failed",
      retry: "Retry",
    },
    playlists: {
      title: "Playlists",
      subtitle:
        "Batch download playlists and channels with unified naming & queue limits",
      selectedCount: "{a} / {b} selected",
      fetch: "Fetch Playlist",
      downloadSelected: "Download ({n})",
      bestQuality: "Best Quality",
      template: "Template:",
      concurrent: "Concurrent:",
      skipFailed: "Auto-skip failed & show final report:",
      on: "On",
      off: "Off",
      selectAll: "Select All",
      deselectAll: "Deselect All",
      range: "Range:",
      apply: "Apply",
    },
    audio: {
      title: "Audio Extract",
      subtitle:
        "Extract, normalize, or trim audio tracks from YouTube or local files",
      lossless: "Lossless",
      placeholder: "Paste YouTube URL or choose a local file...",
      browseFile: "Browse File",
      extractBtn: "Extract Audio",
      formatCodec: "Format & Codec",
      bitrate: "Bitrate",
      normalizeTitle: "Loudness Normalization (ffmpeg)",
      normalizeDesc:
        "Balance volume levels across tracks from different sources",
      enabled: "Enabled",
      disabled: "Disabled",
      trimToggle: "Trim Segment (Optional):",
      start: "Start",
      to: "to",
      end: "End",
      readyTitle: "Ready to extract audio",
      readyTrimDesc: "Extracting from {start} to {end} as {fmt}.",
      readyFullDesc: "Full audio track will be saved as {fmt}{rate}.",
    },
    subs: {
      title: "Subtitles & Metadata",
      subtitle:
        "Configure subtitle tracks, embedded tags, and clean file naming",
      subsBadgeOn: "Subs: {langs}",
      subsBadgeOff: "Subs Off",
      subtitlesTitle: "Subtitles",
      subtitlesDesc: "Download manual or auto-generated captions",
      enabled: "Enabled",
      disabled: "Disabled",
      preferredLangs: "Preferred Languages",
      subSource: "Subtitle Source",
      manualOnly: "Manual Only",
      autoGen: "Auto-generated",
      manualAndAuto: "Manual + Auto",
      outputMode: "Output Mode",
      embedInVideo: "Embed in Video",
      separateSrt: "Separate .srt File",
      metadataTitle: "Embedded Metadata",
      metadataDesc: "Select fields to write into the final media file",
      fields: {
        title: "Title",
        channel: "Channel",
        date: "Upload Date",
        description: "Description",
        thumbnail: "Thumbnail Cover",
      },
      cleanupTitle: "Filename Cleanup",
      cleanupDesc:
        "Strip special characters, emojis, and extra spaces before saving",
    },
    advanced: {
      title: "Advanced Options",
      subtitle:
        "Fine-tune yt-dlp arguments, network limits, and authentication files",
      powerUser: "Power User Mode",
      warning:
        "Warning: Invalid flags or incorrect paths here may cause downloads to fail or stop unexpectedly.",
      extraArgs: "Extra yt-dlp Arguments",
      preview: "Final Command Preview (Read-only)",
      networkTitle: "Network & Connection",
      proxy: "Proxy",
      rateLimit: "Rate Limit",
      userAgent: "User-Agent",
      retries: "Retries",
      authTitle: "Authentication & Archive",
      cookiesLabel: "cookies.txt (Private / Member videos)",
      cookiesPlaceholder: "No cookies file selected",
      archiveLabel: "archive.txt (Skip already downloaded)",
      archivePlaceholder: "No archive file selected",
      browse: "Browse",
    },
    settings: {
      title: "Settings",
      subtitle: "Customize appearance, binary paths, updates, and privacy",
      tabs: {
        general: "General & Language",
        paths: "Paths & Binaries",
        updates: "Updates & Privacy",
      },
      language: "Language",
      languageDesc: "Choose interface display language",
      direction: "Layout Direction",
      directionDesc: "Switch between LTR and RTL",
      theme: "Theme",
      themeDesc: "Light, Dark, or match system preference",
      themes: { Light: "Light", Dark: "Dark", Auto: "Auto" },
      closeBehavior: "Close Behavior",
      closeDesc: "Action when closing the main window",
      minimizeTray: "Minimize to Tray",
      quitApp: "Quit App",
      defaultFolder: "Default Download Folder",
      change: "Change",
      checkTest: "Check Version / Test",
      detectedYtdlp: "Detected (v2025.12.08)",
      detectedFfmpeg: "Detected (v7.1)",
      verifiedYtdlp: "Verified OK (v2025.12.08)",
      verifiedFfmpeg: "Verified OK (v7.1)",
      autoUpdate: "Auto-update from GitHub Releases",
      autoUpdateDesc:
        "Automatically check and download new versions of Hameli",
      enabled: "Enabled",
      disabled: "Disabled",
      linkPolicy: "Link Inspection Policy",
      linkPolicyDesc: "Control when metadata is fetched for pasted URLs",
      onPaste: "On Paste",
      manualOnly: "Manual Only",
      resetTitle: "Reset Settings",
      resetDesc: "Restore all preferences back to factory defaults",
      resetBtn: "Reset to Defaults",
    },
  },
  ar: {
    appName: "حَمّلي",
    nav: {
      Queue: "التحميل السريع",
      Playlists: "قوائم التشغيل",
      "Audio Extract": "استخراج الصوت",
      "Subtitle & Metadata": "الترجمة والبيانات",
      "Advanced Option": "خيارات متقدمة",
      Settings: "الإعدادات",
    } as Record<PageKey, string>,
    sidebar: {
      pin: "تثبيت القائمة",
      hide: "إخفاء القائمة",
    },
    queue: {
      title: "التحميل السريع",
      subtitle: "الصق الرابط، افحص تفاصيل الفيديو، وحمّل بضغطة واحدة",
      ready: "جاهز",
      downloading: "جاري التحميل",
      paused: "متوقف مؤقتًا",
      paste: "لصق",
      inspect: "فحص الرابط",
      download: "تحميل",
      best: "الأفضل",
      saveTo: "الحفظ في",
      thumbnail: "الصورة المصغرة",
      duration: "المدة",
      hide: "إخفاء",
      activeTransfer: "التحميل الحالي",
      downloadingVideo: "جاري تحميل الفيديو...",
      speed: "السرعة",
      eta: "الوقت المتبقي",
      pause: "إيقاف مؤقت",
      resume: "استئناف",
      cancel: "إلغاء",
      openFolder: "فتح المجلد",
      sessionHistory: "سجل الجلسة",
      lastOps: "آخر {n} عمليات",
      completed: "مكتمل",
      failed: "فشل",
      retry: "إعادة المحاولة",
    },
    playlists: {
      title: "قوائم التشغيل",
      subtitle:
        "تحميل قوائم التشغيل والقنوات بتسمية موحدة والتحكم في الطابور",
      selectedCount: "تم تحديد {a} من {b}",
      fetch: "جلب القائمة",
      downloadSelected: "تحميل ({n})",
      bestQuality: "أفضل جودة",
      template: "قالب الاسم:",
      concurrent: "التحميلات المتزامنة:",
      skipFailed: "تخطي العناصر الفاشلة تلقائيًا مع تقرير نهائي:",
      on: "مفعّل",
      off: "معطّل",
      selectAll: "تحديد الكل",
      deselectAll: "إلغاء التحديد",
      range: "النطاق:",
      apply: "تطبيق",
    },
    audio: {
      title: "استخراج الصوت",
      subtitle: "استخراج وتطبيع أو قص المقاطع الصوتية من يوتيوب أو ملف محلي",
      lossless: "بدون فقدان",
      placeholder: "الصق رابط يوتيوب أو اختر ملفًا من جهازك...",
      browseFile: "اختيار ملف",
      extractBtn: "استخراج الصوت",
      formatCodec: "الصيغة والترميز",
      bitrate: "معدل البت (Bitrate)",
      normalizeTitle: "تطبيع مستوى الصوت (ffmpeg)",
      normalizeDesc: "موازنة مستوى الصوت عند تجميع مقاطع من مصادر مختلفة",
      enabled: "مفعّل",
      disabled: "معطّل",
      trimToggle: "قص جزء محدد (اختياري):",
      start: "البداية",
      to: "إلى",
      end: "النهاية",
      readyTitle: "جاهز لاستخراج الصوت",
      readyTrimDesc: "سيتم القص من {start} إلى {end} بصيغة {fmt}.",
      readyFullDesc: "سيتم حفظ الملف الصوتي بالكامل بصيغة {fmt}{rate}.",
    },
    subs: {
      title: "الترجمة والبيانات الوصفية",
      subtitle: "تخصيص ملفات الترجمة وبيانات الفيديو وتنظيف أسماء الملفات",
      subsBadgeOn: "الترجمة: {langs}",
      subsBadgeOff: "الترجمة معطلة",
      subtitlesTitle: "الترجمة (Subtitles)",
      subtitlesDesc: "تحميل الترجمة اليدوية أو المولدة تلقائيًا",
      enabled: "مفعّل",
      disabled: "معطّل",
      preferredLangs: "اللغات المفضلة",
      subSource: "مصدر الترجمة",
      manualOnly: "يدوية فقط",
      autoGen: "تلقائية فقط",
      manualAndAuto: "يدوية + تلقائية",
      outputMode: "طريقة الحفظ",
      embedInVideo: "دمج داخل الفيديو",
      separateSrt: "ملف .srt منفصل",
      metadataTitle: "البيانات الوصفية (Metadata)",
      metadataDesc: "اختر البيانات التي سيتم تضمينها داخل الملف النهائي",
      fields: {
        title: "العنوان",
        channel: "القناة",
        date: "تاريخ الرفع",
        description: "الوصف",
        thumbnail: "صورة الغلاف",
      },
      cleanupTitle: "تنظيف أسماء الملفات",
      cleanupDesc: "إزالة الرموز المزعجة وتوحيد شكل اسم الملف قبل الحفظ",
    },
    advanced: {
      title: "خيارات متقدمة",
      subtitle: "تخصيص معاملات yt-dlp وإعدادات الشبكة وملفات المصادقة",
      powerUser: "وضع المحترفين",
      warning:
        "تنبيه: أي خطأ في المعاملات أو المسارات هنا قد يؤدي إلى توقف التحميل أو فشله.",
      extraArgs: "معاملات yt-dlp إضافية",
      preview: "معاينة الأمر النهائي (للقراءة فقط)",
      networkTitle: "الشبكة والاتصال",
      proxy: "البروكسي (Proxy)",
      rateLimit: "تحديد السرعة (Rate Limit)",
      userAgent: "User-Agent",
      retries: "عدد مرات إعادة المحاولة",
      authTitle: "المصادقة والأرشفة",
      cookiesLabel: "cookies.txt (للمحتوى الخاص)",
      cookiesPlaceholder: "لم يتم اختيار ملف cookies",
      archiveLabel: "archive.txt (لتجنب إعادة التحميل)",
      archivePlaceholder: "لم يتم اختيار ملف archive",
      browse: "استعراض",
    },
    settings: {
      title: "الإعدادات",
      subtitle: "تخصيص اللغة والاتجاه والمسارات والتحديثات والخصوصية",
      tabs: {
        general: "العام واللغة",
        paths: "المسارات والباينري",
        updates: "التحديثات والخصوصية",
      },
      language: "اللغة",
      languageDesc: "اختر لغة عرض واجهة البرنامج",
      direction: "اتجاه الواجهة",
      directionDesc: "التبديل بين من اليسار لليمين ومن اليمين لليسار",
      theme: "المظهر (Theme)",
      themeDesc: "فاتح، داكن، أو تلقائي حسب النظام",
      themes: { Light: "فاتح", Dark: "داكن", Auto: "تلقائي" },
      closeBehavior: "سلوك الإغلاق",
      closeDesc: "الإجراء عند إغلاق النافذة الرئيسية",
      minimizeTray: "تصغير للـ Tray",
      quitApp: "إنهاء البرنامج",
      defaultFolder: "مجلد الحفظ الافتراضي",
      change: "تغيير",
      checkTest: "فحص الإصدار / اختبار",
      detectedYtdlp: "مكتشف (v2025.12.08)",
      detectedFfmpeg: "مكتشف (v7.1)",
      verifiedYtdlp: "تم التحقق بنجاح (v2025.12.08)",
      verifiedFfmpeg: "تم التحقق بنجاح (v7.1)",
      autoUpdate: "التحديث التلقائي من GitHub Releases",
      autoUpdateDesc: "التحقق تلقائيًا من التحديثات الجديدة وتحميلها",
      enabled: "مفعّل",
      disabled: "معطّل",
      linkPolicy: "سياسة فحص الروابط",
      linkPolicyDesc: "تحديد متى يتم جلب بيانات الرابط بعد اللصق",
      onPaste: "تلقائي عند اللصق",
      manualOnly: "يدوي فقط",
      resetTitle: "إعادة ضبط الإعدادات",
      resetDesc: "استعادة جميع الإعدادات إلى الوضع الافتراضي",
      resetBtn: "إعادة ضبط للافتراضي",
    },
  },
} as const;

type AppSettingsContextValue = {
  language: Language;
  direction: Direction;
  theme: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setLanguage: (lang: Language) => void;
  setDirection: (dir: Direction) => void;
  setTheme: (theme: ThemeMode) => void;
  t: (typeof translations)[Language];
};

const AppSettingsContext = createContext<AppSettingsContextValue | null>(null);

const getSystemPrefersDark = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-color-scheme: dark)").matches;

export const AppSettingsProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguageState] = useState<Language>("en");
  const [direction, setDirectionState] = useState<Direction>("ltr");
  const [theme, setTheme] = useState<ThemeMode>("Auto");
  const [systemDark, setSystemDark] = useState<boolean>(getSystemPrefersDark);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemDark(media.matches);
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    media.addEventListener("change", handler);
    return () => media.removeEventListener("change", handler);
  }, []);

  const resolvedTheme: ResolvedTheme =
    theme === "Auto" ? (systemDark ? "dark" : "light") : theme === "Dark" ? "dark" : "light";

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    setDirectionState(lang === "ar" ? "rtl" : "ltr");
  };

  const setDirection = (dir: Direction) => {
    setDirectionState(dir);
  };

  useEffect(() => {
    document.documentElement.dir = direction;
    document.documentElement.lang = language;
  }, [direction, language]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", resolvedTheme === "dark");
  }, [resolvedTheme]);

  return (
    <AppSettingsContext.Provider
      value={{
        language,
        direction,
        theme,
        resolvedTheme,
        setLanguage,
        setDirection,
        setTheme,
        t: translations[language],
      }}
    >
      {children}
    </AppSettingsContext.Provider>
  );
};

export const useAppSettings = () => {
  const ctx = useContext(AppSettingsContext);
  if (!ctx) {
    throw new Error("useAppSettings must be used inside AppSettingsProvider");
  }
  return ctx;
};
