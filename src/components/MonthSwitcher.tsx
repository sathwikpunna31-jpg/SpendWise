import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatMonthLabel, getCurrentMonthKey, shiftMonthKey } from '../utils/format';

interface MonthSwitcherProps {
  monthKey: string;
  onChange: (nextMonthKey: string) => void;
  allowAll?: boolean;
  compact?: boolean;
}

export function MonthSwitcher({ monthKey, onChange, allowAll = false, compact = false }: MonthSwitcherProps) {
  const isAll = monthKey === 'all';
  const currentMonth = getCurrentMonthKey();

  return (
    <div className="inline-flex items-center gap-1 bg-white dark:bg-[#141e1b] border border-slate-200/80 dark:border-white/[0.08] rounded-full p-1 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      <button
        type="button"
        onClick={() => onChange(isAll ? currentMonth : shiftMonthKey(monthKey, -1))}
        aria-label="Previous month"
        className="w-7 h-7 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.07] transition cursor-pointer"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      <span
        className={`font-medium text-slate-800 dark:text-slate-100 select-none text-center tabular-nums ${
          compact ? 'text-xs min-w-[104px] px-1' : 'text-sm min-w-[126px] px-1.5'
        }`}
      >
        {isAll ? 'All Months' : formatMonthLabel(monthKey)}
      </span>

      <button
        type="button"
        onClick={() => onChange(isAll ? currentMonth : shiftMonthKey(monthKey, 1))}
        aria-label="Next month"
        className="w-7 h-7 rounded-full flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.07] transition cursor-pointer"
      >
        <ChevronRight className="w-4 h-4" />
      </button>

      {allowAll && (
        <button
          type="button"
          onClick={() => onChange(isAll ? currentMonth : 'all')}
          className={`px-2.5 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
            isAll
              ? 'bg-emerald-500 text-white'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.07]'
          }`}
        >
          All
        </button>
      )}
    </div>
  );
}
