import { Pencil, Trash2, User, Users } from 'lucide-react';
import type { Category, Expense } from '../types';
import { formatINR, formatShortDate } from '../utils/format';

interface TransactionItemProps {
  expense: Expense;
  category?: Category;
  showDate?: boolean;
  showActions?: boolean;
  onEdit: (expense: Expense) => void;
  onDelete?: (expense: Expense) => void;
}

export function TransactionItem({
  expense,
  category,
  showDate = false,
  showActions = false,
  onEdit,
  onDelete,
}: TransactionItemProps) {
  const dotColor = category?.color ?? (expense.type === 'family' ? '#10b981' : '#64748b');
  const displayCategory = category?.name ?? expense.categoryName ?? 'Uncategorized';
  const initial = (displayCategory.trim()[0] || '?').toUpperCase();

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onEdit(expense)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onEdit(expense);
        }
      }}
      className="group flex items-center gap-3.5 px-4 py-3.5 hover:bg-slate-50/90 dark:hover:bg-white/[0.03] active:bg-slate-100/70 dark:active:bg-white/[0.05] transition cursor-pointer"
    >
      {/* Category Badge */}
      <div
        className="w-10 h-10 rounded-2xl shrink-0 flex items-center justify-center font-display font-bold text-sm"
        style={{
          backgroundColor: `${dotColor}1A`,
          color: dotColor,
        }}
      >
        {initial}
      </div>

      {/* Main Details */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="font-medium text-[15px] text-slate-900 dark:text-slate-100 truncate">
            {expense.description || displayCategory}
          </p>
        </div>

        <div className="flex items-center gap-x-2 gap-y-0.5 mt-0.5 flex-wrap text-xs text-slate-500 dark:text-slate-400">
          <span className="truncate max-w-[120px]">{displayCategory}</span>
          <span
            className={`inline-flex items-center gap-1 font-medium whitespace-nowrap ${
              expense.type === 'family'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <span className="text-slate-300 dark:text-slate-600 font-normal">•</span>
            {expense.type === 'family' ? (
              <Users className="w-3 h-3" />
            ) : (
              <User className="w-3 h-3" />
            )}
            {expense.type === 'family' ? 'Family' : 'Personal'}
          </span>
          {showDate && (
            <span className="inline-flex items-center gap-2 whitespace-nowrap">
              <span className="text-slate-300 dark:text-slate-600">•</span>
              <span>{formatShortDate(expense.date)}</span>
            </span>
          )}
          {expense.paymentMethod && (
            <span className="hidden sm:inline-flex items-center gap-2 whitespace-nowrap">
              <span className="text-slate-300 dark:text-slate-600">•</span>
              <span>{expense.paymentMethod}</span>
            </span>
          )}
        </div>
      </div>

      {/* Amount & Optional Actions */}
      <div className="flex items-center gap-2 shrink-0">
        <span className="font-display font-semibold text-[15px] tabular-nums text-slate-900 dark:text-white">
          {formatINR(expense.amount)}
        </span>

        {showActions && (
          <div className="hidden sm:flex items-center gap-0.5 ml-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEdit(expense);
              }}
              aria-label="Edit expense"
              className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 transition cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            {onDelete && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(expense);
                }}
                aria-label="Delete expense"
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
