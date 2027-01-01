import { ArrowRight, Plus, User, Users, Wallet } from 'lucide-react';
import type { Category, Expense, ExpenseType } from '../types';
import { computeTotals, filterExpensesByMonth, sortExpensesNewestFirst } from '../utils/analytics';
import { formatINR, formatMonthLabel, getGreeting } from '../utils/format';
import { MonthSwitcher } from './MonthSwitcher';
import { TransactionItem } from './TransactionItem';

interface HomeViewProps {
  expenses: Expense[];
  categories: Category[];
  monthKey: string;
  onChangeMonth: (monthKey: string) => void;
  onAddExpense: (defaultType?: ExpenseType) => void;
  onEditExpense: (expense: Expense) => void;
  onOpenTransactions: (filterType?: 'all' | ExpenseType) => void;
}

export function HomeView({
  expenses,
  categories,
  monthKey,
  onChangeMonth,
  onAddExpense,
  onEditExpense,
  onOpenTransactions,
}: HomeViewProps) {
  const monthExpenses = filterExpensesByMonth(expenses, monthKey);
  const totals = computeTotals(monthExpenses);
  const recent = sortExpensesNewestFirst(monthExpenses).slice(0, 6);
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  const familyPct = totals.total > 0 ? (totals.family / totals.total) * 100 : 0;
  const personalPct = totals.total > 0 ? 100 - familyPct : 0;
  const familyPctRounded = totals.total > 0 ? Math.round(familyPct) : 0;
  const personalPctRounded = totals.total > 0 ? 100 - familyPctRounded : 0;

  return (
    <div className="space-y-5 animate-view-in">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 md:hidden mb-1">
            <div className="w-6 h-6 rounded-lg bg-emerald-500 flex items-center justify-center">
              <span className="text-white font-display font-extrabold text-xs leading-none">₹</span>
            </div>
            <span className="font-display font-bold text-sm tracking-tight text-slate-900 dark:text-white">
              SpendWise
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-[#111816] dark:text-white">
            {getGreeting()}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Here is your spending for {formatMonthLabel(monthKey)}.
          </p>
        </div>
        <div className="self-start sm:self-auto">
          <MonthSwitcher monthKey={monthKey} onChange={onChangeMonth} />
        </div>
      </header>

      {/* Hero Total Card */}
      <section className="relative overflow-hidden rounded-3xl bg-white dark:bg-[#131d1a] border border-slate-200/80 dark:border-white/[0.08] p-6 sm:p-7 shadow-[0_2px_12px_rgba(16,185,129,0.06)]">
        <div className="absolute -top-12 -right-12 w-40 h-40 rounded-full bg-emerald-500/[0.07] dark:bg-emerald-400/[0.08] blur-2xl pointer-events-none" />

        <div className="relative">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Total Spent • {formatMonthLabel(monthKey, true)}
            </span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {totals.count} {totals.count === 1 ? 'expense' : 'expenses'}
            </span>
          </div>

          <div className="mt-2 font-display font-extrabold text-4xl sm:text-5xl tracking-tight tabular-nums text-[#111816] dark:text-white">
            {formatINR(totals.total)}
          </div>

          {/* Family vs Personal proportional bar */}
          <div className="mt-5">
            <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-white/[0.07] overflow-hidden flex">
              {totals.total > 0 ? (
                <>
                  <div
                    className="h-full bg-emerald-500 transition-all duration-500"
                    style={{ width: `${familyPct}%` }}
                  />
                  <div
                    className="h-full bg-slate-700 dark:bg-slate-400 transition-all duration-500"
                    style={{ width: `${personalPct}%` }}
                  />
                </>
              ) : (
                <div className="h-full w-full bg-slate-200/60 dark:bg-white/[0.06]" />
              )}
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Family {familyPctRounded}%
              </span>
              <span className="inline-flex items-center gap-1.5">
                Personal {personalPctRounded}%
                <span className="w-2 h-2 rounded-full bg-slate-700 dark:bg-slate-400" />
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Split Cards: Family & Personal */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onOpenTransactions('family')}
          className="text-left rounded-2xl bg-white dark:bg-[#131d1a] border border-slate-200/80 dark:border-white/[0.08] p-4 sm:p-5 hover:border-emerald-300 dark:hover:border-emerald-500/40 active:scale-[0.99] transition cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Users className="w-4.5 h-4.5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-emerald-500 group-hover:translate-x-0.5 transition" />
          </div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Family</div>
          <div className="mt-0.5 font-display font-bold text-xl sm:text-2xl tabular-nums text-[#111816] dark:text-white">
            {formatINR(totals.family)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
            {totals.familyCount} {totals.familyCount === 1 ? 'entry' : 'entries'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenTransactions('personal')}
          className="text-left rounded-2xl bg-white dark:bg-[#131d1a] border border-slate-200/80 dark:border-white/[0.08] p-4 sm:p-5 hover:border-slate-300 dark:hover:border-slate-500/40 active:scale-[0.99] transition cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 flex items-center justify-center">
              <User className="w-4.5 h-4.5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-slate-600 dark:group-hover:text-slate-300 group-hover:translate-x-0.5 transition" />
          </div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Personal</div>
          <div className="mt-0.5 font-display font-bold text-xl sm:text-2xl tabular-nums text-[#111816] dark:text-white">
            {formatINR(totals.personal)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
            {totals.personalCount} {totals.personalCount === 1 ? 'entry' : 'entries'}
          </div>
        </button>
      </section>

      {/* Large Easy Add Expense Button */}
      <button
        type="button"
        onClick={() => onAddExpense()}
        className="w-full flex items-center justify-center gap-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 active:scale-[0.99] text-white font-display font-bold text-base py-4 px-6 shadow-md shadow-emerald-500/20 transition cursor-pointer"
      >
        <Plus className="w-5 h-5 stroke-[2.75]" />
        Add Expense
      </button>

      {/* Recent Transactions */}
      <section className="rounded-3xl bg-white dark:bg-[#131d1a] border border-slate-200/80 dark:border-white/[0.08] overflow-hidden">
        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-slate-100 dark:border-white/[0.06]">
          <h2 className="font-display font-semibold text-base text-[#111816] dark:text-white">
            Recent Transactions
          </h2>
          {monthExpenses.length > 0 && (
            <button
              type="button"
              onClick={() => onOpenTransactions('all')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 cursor-pointer"
            >
              See all
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {recent.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-500 flex items-center justify-center mx-auto mb-3">
              <Wallet className="w-6 h-6" />
            </div>
            <p className="font-medium text-sm text-slate-800 dark:text-slate-200">
              No expenses for {formatMonthLabel(monthKey)} yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs mx-auto">
              Tap Add Expense above to record your first personal or family expense in seconds.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-white/[0.05]">
            {recent.map((exp) => (
              <TransactionItem
                key={exp.id}
                expense={exp}
                category={categoryMap.get(exp.categoryId)}
                showDate
                onEdit={onEditExpense}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
