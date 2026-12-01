import { ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';

interface GlassContainerProps {
  children: ReactNode;
  className?: string;
  hover?: boolean;
}

export function GlassCard({ children, className = '', hover = false }: GlassContainerProps) {
  return (
    <div
      className={`glass-card rounded-[24px] ${hover ? 'glass-card-hover' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

export function GlassPanel({ children, className = '', hover = false }: GlassContainerProps) {
  return (
    <div
      className={`glass-panel rounded-[26px] ${hover ? 'glass-card-hover' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

type BadgeTone = 'brand' | 'gold' | 'success' | 'warning' | 'danger' | 'neutral';

const badgeTones: Record<BadgeTone, string> = {
  brand: 'bg-[#8B2452]/12 text-[#8B2452] border-[#8B2452]/25',
  gold: 'bg-[#D9A441]/18 text-[#7C5810] border-[#D9A441]/45',
  success: 'bg-emerald-500/12 text-emerald-800 border-emerald-500/30',
  warning: 'bg-amber-500/14 text-amber-900 border-amber-500/30',
  danger: 'bg-red-500/12 text-red-800 border-red-500/30',
  neutral: 'bg-white/60 text-[#25212A] border-white/80',
};

export function GlassBadge({
  children,
  tone = 'brand',
  className = '',
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-semibold backdrop-blur-sm ${badgeTones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function GlassStatCard({
  label,
  value,
  icon,
  hint,
  className = '',
}: {
  label: string;
  value: string | number;
  icon?: ReactNode;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={`glass-card glass-card-hover rounded-[22px] p-5 space-y-2 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#77717D]">{label}</span>
        {icon && (
          <span className="w-8 h-8 rounded-xl bg-[#8B2452]/10 text-[#8B2452] flex items-center justify-center shrink-0">
            {icon}
          </span>
        )}
      </div>
      <p className="text-2xl font-serif font-bold text-[#25212A] tracking-tight">{value}</p>
      {hint && <p className="text-xs text-[#77717D]">{hint}</p>}
    </div>
  );
}

export function GlassTabs({
  tabs,
  activeKey,
  onChange,
  className = '',
}: {
  tabs: Array<{ key: string; label: string }>;
  activeKey: string;
  onChange: (key: string) => void;
  className?: string;
}) {
  return (
    <div
      className={`inline-flex flex-wrap gap-1.5 p-1.5 rounded-2xl glass-subtle ${className}`}
      role="tablist"
    >
      {tabs.map((tab) => {
        const active = tab.key === activeKey;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.key)}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              active
                ? 'bg-[#8B2452] text-white shadow-sm'
                : 'text-[#77717D] hover:text-[#25212A] hover:bg-white/60'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

export function GlassModal({
  isOpen,
  title,
  onClose,
  children,
  maxWidthClass = 'max-w-lg',
}: {
  isOpen: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  maxWidthClass?: string;
}) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#25212A]/45 backdrop-blur-sm px-4"
    >
      <div className={`glass-panel rounded-[26px] w-full ${maxWidthClass} p-6 sm:p-7 space-y-4`}>
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-xl font-serif font-bold text-[#8B2452]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-xl hover:bg-[#8B2452]/10 text-[#77717D] hover:text-[#25212A] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function GlassAccordion({
  items,
  defaultOpenIndex = 0,
}: {
  items: Array<{ q: string; a: string }>;
  defaultOpenIndex?: number | null;
}) {
  const [openIdx, setOpenIdx] = useState<number | null>(defaultOpenIndex);

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={item.q} className="glass-card rounded-[20px] overflow-hidden transition-all">
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? null : idx)}
              aria-expanded={isOpen}
              className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left font-semibold text-sm sm:text-base text-[#25212A] hover:bg-white/35 transition-colors cursor-pointer"
            >
              <span>{item.q}</span>
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-all ${
                  isOpen ? 'bg-[#8B2452] text-white rotate-180' : 'bg-[#8B2452]/10 text-[#8B2452]'
                }`}
              >
                <ChevronDown className="w-4 h-4" />
              </span>
            </button>
            {isOpen && (
              <div className="px-5 sm:px-6 pb-5 text-sm text-[#77717D] leading-relaxed border-t border-white/50 pt-3">
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function GlassPagination({
  page,
  totalPages,
  prevLabel,
  nextLabel,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  prevLabel: string;
  nextLabel: string;
  onPageChange: (next: number) => void;
}) {
  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-center gap-3 pt-2">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-card text-xs sm:text-sm font-semibold text-[#25212A] hover:bg-white/80 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-all"
      >
        <ChevronLeft className="w-4 h-4" />
        <span>{prevLabel}</span>
      </button>
      <span className="px-4 py-2 rounded-xl glass-subtle text-xs sm:text-sm font-semibold text-[#8B2452]">
        {page} / {totalPages}
      </span>
      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-card text-xs sm:text-sm font-semibold text-[#25212A] hover:bg-white/80 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-all"
      >
        <span>{nextLabel}</span>
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}

export function GlassTable({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`glass-card rounded-[24px] overflow-x-auto ${className}`}>
      <table className="w-full text-sm text-left border-collapse">{children}</table>
    </div>
  );
}

export function GlassFilterPanel({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`glass-panel rounded-[26px] p-5 sm:p-6 ${className}`}>{children}</div>;
}
