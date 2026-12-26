export const pillTrackClass =
  "flex items-center gap-1 rounded-full bg-white/60 dark:bg-[#0F172A] border border-black/10 dark:border-[#1E293B] p-1";

export const pillBtnClass = (active: boolean) =>
  `rounded-full px-4 py-1 text-xs font-medium border transition-colors cursor-pointer ${
    active
      ? "bg-slate-900 border-slate-900 text-white dark:bg-[#1E293B] dark:border-[#475569] dark:text-[#F8FAFC]"
      : "border-transparent text-slate-600 hover:bg-white dark:bg-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1E293B]/60"
  }`;
