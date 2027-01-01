import { useMemo, useState } from 'react';
import { ReceiptText, Search, X } from 'lucide-react';
import type { Category, Expense, SummaryScope } from '../types';
import {
  computeTotals,
  filterExpensesByMonth,
  filterExpensesByScope,
  groupExpensesByDate,
} from '../utils/analytics';
import { formatDateHeading, formatINR } from '../utils/format';
import { MonthSwitcher } from './MonthSwitcher';
import { TransactionItem } from './TransactionItem';

interface TransactionsViewProps {
  expenses: Expense[];
  categories: Category[];
  monthKey: string;
  onChangeMonth: (monthKey: string) => void;
  scopeFilter: SummaryScope;
  onChangeScopeFilter: (scope: SummaryScope) => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expense: Expense) => Promise<void>;
}

export function TransactionsView({
  expenses,
  categories,
  monthKey,
  onChangeMonth,
  scopeFilter,
  onChangeScopeFilter,
  onEditExpense,
  onDeleteExpense,
}: TransactionsViewProps) {
  const [query, setQuery] = useState('');

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const filtered = useMemo(() => {
    const byMonth = filterExpensesByMonth(expenses, monthKey);
    const byScope = filterExpensesByScope(byMonth, scopeFilter);
    const q = query.trim().toLowerCase();
    if (!q) return byScope;
    return byScope.filter((e) => {
      const catName = categoryMap.get(e.categoryId)?.name ?? e.categoryName;
      return (
        e.description.toLowerCase().includes(q) ||
        catName.toLowerCase().includes(q) ||
        (e.paymentMethod?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [expenses, monthKey, scopeFilter, query, categoryMap]);

  const totals = useMemo(() => computeTotals(filtered), [filtered]);
  const groups = useMemo(() => groupExpensesByDate(filtered), [filtered]);

  return (
    <div className="space-y-4 animate-view-in">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#111816] dark:text-white">
            Transactions
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Tap any expense to edit or delete.
          </p>
        </div>
        <div className="self-start sm:self-auto">
          <MonthSwitcher monthKey={monthKey} onChange={onChangeMonth} allowAll compact />
        </div>
      </header>

      {/* Search & Scope Filter */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by description, category..."
            aria-label="Search transactions"
            className="w-full rounded-2xl bg-white dark:bg-[#131d1a] border border-slate-200/80 dark:border-white/[0.08] pl-10 pr-9 py-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 transition"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="inline-flex p-1 rounded-xl bg-slate-200/60 dark:bg-white/[0.06]">
            {(['all', 'family', 'personal'] as SummaryScope[]).map((s) => {
              const active = scopeFilter === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => onChangeScopeFilter(s)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize transition cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#1b2924] text-emerald-700 dark:text-emerald-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {s === 'all' ? 'All' : s === 'family' ? 'Family' : 'Personal'}
                </button>
              );
            })}
          </div>

          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {totals.count} {totals.count === 1 ? 'item' : 'items'} •{' '}
            <span className="font-semibold text-slate-900 dark:text-white">
              {formatINR(totals.total)}
            </span>
          </div>
        </div>
      </div>

      {/* Grouped List */}
      {groups.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#131d1a] border border-slate-200/80 dark:border-white/[0.08] px-6 py-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-white/[0.06] text-slate-400 flex items-center justify-center mx-auto mb-3">
            <ReceiptText className="w-6 h-6" />
          </div>
          <p className="font-medium text-sm text-slate-800 dark:text-slate-200">
            No matching transactions
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {query
              ? 'Try a different search term or clear your filters.'
              : 'No expenses recorded for this selection yet.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => (
            <section
              key={group.date}
              className="rounded-3xl bg-white dark:bg-[#131d1a] border border-slate-200/80 dark:border-white/[0.08] overflow-hidden"
            >
              <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50/70 dark:bg-white/[0.025] border-b border-slate-100 dark:border-white/[0.05]">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {formatDateHeading(group.date)}
                </span>
                <span className="text-xs font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                  {formatINR(group.total)}
                </span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                {group.items.map((exp) => (
                  <TransactionItem
                    key={exp.id}
                    expense={exp}
                    category={categoryMap.get(exp.categoryId)}
                    showActions
                    onEdit={onEditExpense}
                    onDelete={(e) => void onDeleteExpense(e)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
