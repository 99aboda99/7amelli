import type { ReactNode } from "react";

type PageHeaderProps = {
  title: string;
  subtitle?: string;
  right?: ReactNode;
};

export const PageHeader = ({ title, subtitle, right }: PageHeaderProps) => (
  <header className="flex flex-wrap items-center justify-between gap-4">
    <div>
      <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-[#F8FAFC]">
        {title}
      </h1>
      {subtitle && (
        <p className="text-sm text-slate-500 dark:text-[#94A3B8]">{subtitle}</p>
      )}
    </div>
    {right}
  </header>
);
