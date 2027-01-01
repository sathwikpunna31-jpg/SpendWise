import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Copy,
  FileSpreadsheet,
  FileText,
  MessageCircle,
  PieChart as PieChartIcon,
  Share2,
} from 'lucide-react';
import type { Category, Expense, SummaryScope } from '../types';
import {
  computeCategoryBreakdown,
  computeMonthlyTrend,
  computeTotals,
  filterExpensesByMonth,
} from '../utils/analytics';
import {
  buildShareSummaryText,
  buildWhatsAppUrl,
  exportMonthlyExcel,
  exportMonthlyPDF,
} from '../utils/export';
import { formatINR, formatMonthLabel } from '../utils/format';
import { MonthSwitcher } from './MonthSwitcher';

interface SummaryViewProps {
  expenses: Expense[];
  categories: Category[];
  monthKey: string;
  onChangeMonth: (monthKey: string) => void;
  effectiveTheme: 'light' | 'dark';
  onNotify: (message: string, tone?: 'success' | 'info' | 'error') => void;
}

const FAMILY_COLOR = '#10b981';
const PERSONAL_COLOR_LIGHT = '#334155';
const PERSONAL_COLOR_DARK = '#94a3b8';

export function SummaryView({
  expenses,
  categories,
  monthKey,
  onChangeMonth,
  effectiveTheme,
  onNotify,
}: SummaryViewProps) {
  const [catScope, setCatScope] = useState<SummaryScope>('all');
  const [shareScope, setShareScope] = useState<SummaryScope>('family');
  const [showPreview, setShowPreview] = useState<boolean>(false);

  const personalColor = effectiveTheme === 'dark' ? PERSONAL_COLOR_DARK : PERSONAL_COLOR_LIGHT;
  const gridColor = effectiveTheme === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)';
  const axisColor = effectiveTheme === 'dark' ? '#94a3b8' : '#64748b';
  const tooltipBg = effectiveTheme === 'dark' ? '#141e1b' : '#ffffff';
  const tooltipBorder = effectiveTheme === 'dark' ? 'rgba(255,255,255,0.1)' : '#e2e8f0';

  const monthExpenses = useMemo(
    () => filterExpensesByMonth(expenses, monthKey),
    [expenses, monthKey]
  );
  const totals = useMemo(() => computeTotals(monthExpenses), [monthExpenses]);
  const breakdown = useMemo(
    () => computeCategoryBreakdown(monthExpenses, categories, catScope),
    [monthExpenses, categories, catScope]
  );
  const trend = useMemo(() => computeMonthlyTrend(expenses, monthKey, 6), [expenses, monthKey]);

  const pieData = useMemo(
    () => [
      { name: 'Family', value: totals.family, color: FAMILY_COLOR },
      { name: 'Personal', value: totals.personal, color: personalColor },
    ].filter((d) => d.value > 0),
    [totals.family, totals.personal, personalColor]
  );

  const shareText = useMemo(
    () => buildShareSummaryText({ expenses, categories, monthKey, scope: shareScope }),
    [expenses, categories, monthKey, shareScope]
  );

  const handleWhatsAppShare = () => {
    const url = buildWhatsAppUrl(shareText);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      onNotify('Summary copied to clipboard');
    } catch {
      // Fallback textarea copy
      const el = document.createElement('textarea');
      el.value = shareText;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      onNotify('Summary copied to clipboard');
    }
  };

  const handleExportPdf = async () => {
    try {
      const file = await exportMonthlyPDF({ expenses, categories, monthKey, scope: shareScope });
      onNotify(`Saved ${file}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'PDF export failed', 'error');
    }
  };

  const handleExportExcel = async () => {
    try {
      const file = await exportMonthlyExcel({ expenses, categories, monthKey, scope: shareScope });
      onNotify(`Saved ${file}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Excel export failed', 'error');
    }
  };

  const familyPct = totals.total > 0 ? Math.round((totals.family / totals.total) * 100) : 0;
  const personalPct = totals.total > 0 ? 100 - familyPct : 0;

  return (
    <div className="space-y-5 animate-view-in">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#111816] dark:text-white">
            Monthly Summary
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Clear breakdown for {formatMonthLabel(monthKey)}.
          </p>
        </div>
        <div className="self-start sm:self-auto">
          <MonthSwitcher monthKey={monthKey} onChange={onChangeMonth} />
        </div>
      </header>

      {/* Top 3 KPI Strip */}
      <section className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
        <div className="rounded-2xl bg-white dark:bg-[#131d1a] border border-slate-200/80 dark:border-white/[0.08] p-3.5 sm:p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total</div>
          <div className="mt-1 font-display font-bold text-base sm:text-xl tabular-nums text-[#111816] dark:text-white truncate">
            {formatINR(totals.total)}
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131d1a] border border-slate-200/80 dark:border-white/[0.08] p-3.5 sm:p-4">
          <div className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">Family</div>
          <div className="mt-1 font-display font-bold text-base sm:text-xl tabular-nums text-[#111816] dark:text-white truncate">
            {formatINR(totals.family)}
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131d1a] border border-slate-200/80 dark:border-white/[0.08] p-3.5 sm:p-4">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Personal</div>
          <div className="mt-1 font-display font-bold text-base sm:text-xl tabular-nums text-[#111816] dark:text-white truncate">
            {formatINR(totals.personal)}
          </div>
        </div>
      </section>

      {/* Family vs Personal Donut */}
      <section className="rounded-3xl bg-white dark:bg-[#131d1a] border border-slate-200/80 dark:border-white/[0.08] p-5 sm:p-6">
        <h2 className="font-display font-semibold text-base text-[#111816] dark:text-white mb-4">
          Family vs Personal
        </h2>

        {totals.total === 0 ? (
          <div className="py-8 text-center">
            <PieChartIcon className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No spending recorded for {formatMonthLabel(monthKey)}.
            </p>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="w-44 h-44 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={76}
                    paddingAngle={pieData.length > 1 ? 3 : 0}
                    stroke="none"
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number) => [formatINR(value), '']}
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      borderColor: tooltipBorder,
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="flex-1 w-full space-y-3">
              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-500/10">
                <div className="flex items-center gap-2.5">
                  <span className="w-3 h-3 rounded-full bg-emerald-500" />
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">Family</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {familyPct}% • {totals.familyCount} {totals.familyCount === 1 ? 'entry' : 'entries'}
                    </div>
                  </div>
                </div>
                <span className="font-display font-bold text-base tabular-nums text-emerald-700 dark:text-emerald-300">
                  {formatINR(totals.family)}
                </span>
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-100/80 dark:bg-white/[0.05]">
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: personalColor }}
                  />
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">Personal</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {personalPct}% • {totals.personalCount} {totals.personalCount === 1 ? 'entry' : 'entries'}
                    </div>
                  </div>
                </div>
                <span className="font-display font-bold text-base tabular-nums text-slate-800 dark:text-slate-100">
                  {formatINR(totals.personal)}
                </span>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Category-wise Spending */}
      <section className="rounded-3xl bg-white dark:bg-[#131d1a] border border-slate-200/80 dark:border-white/[0.08] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2 flex-wrap mb-4">
          <h2 className="font-display font-semibold text-base text-[#111816] dark:text-white">
            Category Breakdown
          </h2>
          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-white/[0.06]">
            {(['all', 'family', 'personal'] as SummaryScope[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setCatScope(s)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  catScope === s
                    ? 'bg-white dark:bg-[#1c2b26] text-emerald-700 dark:text-emerald-300 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {s === 'all' ? 'All' : s === 'family' ? 'Family' : 'Personal'}
              </button>
            ))}
          </div>
        </div>

        {breakdown.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
            No {catScope === 'all' ? '' : `${catScope} `}expenses in this month.
          </p>
        ) : (
          <div className="space-y-3.5">
            {breakdown.map((item) => (
              <div key={`${item.type}-${item.categoryId || item.name}`}>
                <div className="flex items-center justify-between text-sm mb-1.5 gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="font-medium text-slate-800 dark:text-slate-100 truncate">
                      {item.name}
                    </span>
                    {catScope === 'all' && (
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-white/[0.06] text-slate-500 dark:text-slate-400 capitalize shrink-0">
                        {item.type}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <span className="text-xs text-slate-400 dark:text-slate-500">
                      {item.percentage}%
                    </span>
                    <span className="font-display font-semibold text-slate-900 dark:text-white">
                      {formatINR(item.amount)}
                    </span>
                  </div>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-white/[0.07] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.max(item.percentage, 2)}%`,
                      backgroundColor: item.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Monthly Trend (6 months) */}
      <section className="rounded-3xl bg-white dark:bg-[#131d1a] border border-slate-200/80 dark:border-white/[0.08] p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display font-semibold text-base text-[#111816] dark:text-white">
            6-Month Trend
          </h2>
          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
              Family
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-sm"
                style={{ backgroundColor: personalColor }}
              />
              Personal
            </span>
          </div>
        </div>

        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={trend} margin={{ top: 6, right: 6, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: axisColor }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v: number) => (v === 0 ? '₹0' : formatINR(v, { compact: true }))}
                tick={{ fontSize: 11, fill: axisColor }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: effectiveTheme === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.03)' }}
                formatter={(value: number, name: string) => [
                  formatINR(value),
                  name === 'family' ? 'Family' : 'Personal',
                ]}
                contentStyle={{
                  backgroundColor: tooltipBg,
                  borderColor: tooltipBorder,
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="family" stackId="a" fill={FAMILY_COLOR} radius={[0, 0, 0, 0]} maxBarSize={36} />
              <Bar dataKey="personal" stackId="a" fill={personalColor} radius={[8, 8, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Share & Export */}
      <section className="rounded-3xl bg-white dark:bg-[#131d1a] border border-slate-200/80 dark:border-white/[0.08] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Share2 className="w-4.5 h-4.5 text-emerald-500" />
            <h2 className="font-display font-semibold text-base text-[#111816] dark:text-white">
              Share &amp; Export
            </h2>
          </div>

          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-white/[0.06]">
            {([
              { id: 'family', label: 'Family' },
              { id: 'personal', label: 'Personal' },
              { id: 'all', label: 'Full Month' },
            ] as Array<{ id: SummaryScope; label: string }>).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setShareScope(opt.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  shareScope === opt.id
                    ? 'bg-white dark:bg-[#1c2b26] text-emerald-700 dark:text-emerald-300 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={handleWhatsAppShare}
            className="flex flex-col items-center justify-center gap-1.5 py-3.5 px-3 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-xs transition active:scale-[0.98] cursor-pointer"
          >
            <MessageCircle className="w-5 h-5" />
            WhatsApp
          </button>

          <button
            type="button"
            onClick={() => void handleCopyText()}
            className="flex flex-col items-center justify-center gap-1.5 py-3.5 px-3 rounded-2xl bg-slate-100 dark:bg-white/[0.07] hover:bg-slate-200/80 dark:hover:bg-white/[0.12] text-slate-800 dark:text-slate-100 font-semibold text-xs transition active:scale-[0.98] cursor-pointer"
          >
            <Copy className="w-5 h-5" />
            Copy Text
          </button>

          <button
            type="button"
            onClick={() => void handleExportPdf()}
            className="flex flex-col items-center justify-center gap-1.5 py-3.5 px-3 rounded-2xl bg-slate-100 dark:bg-white/[0.07] hover:bg-slate-200/80 dark:hover:bg-white/[0.12] text-slate-800 dark:text-slate-100 font-semibold text-xs transition active:scale-[0.98] cursor-pointer"
          >
            <FileText className="w-5 h-5 text-rose-500" />
            Export PDF
          </button>

          <button
            type="button"
            onClick={() => void handleExportExcel()}
            className="flex flex-col items-center justify-center gap-1.5 py-3.5 px-3 rounded-2xl bg-slate-100 dark:bg-white/[0.07] hover:bg-slate-200/80 dark:hover:bg-white/[0.12] text-slate-800 dark:text-slate-100 font-semibold text-xs transition active:scale-[0.98] cursor-pointer"
          >
            <FileSpreadsheet className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            Export Excel
          </button>
        </div>

        <div>
          <button
            type="button"
            onClick={() => setShowPreview((p) => !p)}
            className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
          >
            {showPreview ? 'Hide message preview' : 'Preview shareable text summary'}
          </button>

          {showPreview && (
            <pre className="mt-2.5 whitespace-pre-wrap rounded-2xl bg-slate-50 dark:bg-[#0d1412] border border-slate-200/80 dark:border-white/[0.07] p-4 text-xs font-mono text-slate-700 dark:text-slate-300 leading-relaxed max-h-60 overflow-y-auto">
              {shareText}
            </pre>
          )}
        </div>
      </section>
    </div>
  );
}
