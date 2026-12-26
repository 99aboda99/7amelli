import { useEffect, useState } from "react";
import type { ToastMessage } from "../../context/DownloadContext";

type GlassToastProps = {
  toast: ToastMessage | null;
  onDismiss: () => void;
};

const dotColor: Record<ToastMessage["type"], string> = {
  error: "bg-rose-500",
  success: "bg-emerald-500",
  info: "bg-sky-500",
};

export const GlassToast = ({ toast, onDismiss }: GlassToastProps) => {
  const [rendered, setRendered] = useState<ToastMessage | null>(toast);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (toast) {
      setRendered(toast);
      setClosing(false);
    } else if (rendered) {
      setClosing(true);
      const timer = setTimeout(() => {
        setRendered(null);
        setClosing(false);
      }, 220);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  if (!rendered) return null;

  return (
    <div className="pointer-events-none fixed top-5 inset-x-0 z-50 flex justify-center px-4">
      <div
        role="status"
        className={`pointer-events-auto flex items-center gap-3 max-w-md rounded-full px-5 py-2.5 backdrop-blur-md bg-white/85 dark:bg-[#111827]/85 border border-slate-300/90 dark:border-[#1E293B] shadow-lg shadow-slate-900/10 dark:shadow-black/40 text-xs font-medium text-slate-800 dark:text-[#F8FAFC] ${
          closing ? "animate-glass-toast-out" : "animate-glass-toast-in"
        }`}
      >
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${dotColor[rendered.type]}`}
        />
        <span className="truncate">{rendered.message}</span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="ms-1 rounded-full p-1 text-slate-400 hover:text-slate-700 dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] transition-colors cursor-pointer shrink-0"
        >
          ✕
        </button>
      </div>
    </div>
  );
};
