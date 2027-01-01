import type {
  Category,
  CategoryBreakdownItem,
  Expense,
  ExpenseType,
  MonthlyTrendPoint,
  SummaryScope,
} from '../types';
import { formatMonthLabel, shiftMonthKey } from './format';

const FALLBACK_COLOR = '#64748b';

export function filterExpensesByMonth(expenses: Expense[], monthKey: string): Expense[] {
  if (!monthKey || monthKey === 'all') return expenses;
  return expenses.filter((e) => e.date.startsWith(monthKey));
}

export function filterExpensesByScope(expenses: Expense[], scope: SummaryScope): Expense[] {
  if (scope === 'all') return expenses;
  return expenses.filter((e) => e.type === scope);
}

export function computeTotals(expenses: Expense[]): {
  total: number;
  family: number;
  personal: number;
  familyCount: number;
  personalCount: number;
  count: number;
} {
  let family = 0;
  let personal = 0;
  let familyCount = 0;
  let personalCount = 0;

  for (const e of expenses) {
    if (e.type === 'family') {
      family += e.amount;
      familyCount += 1;
    } else {
      personal += e.amount;
      personalCount += 1;
    }
  }

  return {
    total: round2(family + personal),
    family: round2(family),
    personal: round2(personal),
    familyCount,
    personalCount,
    count: expenses.length,
  };
}

export function computeCategoryBreakdown(
  expenses: Expense[],
  categories: Category[],
  scope: SummaryScope = 'all'
): CategoryBreakdownItem[] {
  const scoped = filterExpensesByScope(expenses, scope);
  const total = scoped.reduce((sum, e) => sum + e.amount, 0);
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  const buckets = new Map<
    string,
    { categoryId: string; name: string; type: ExpenseType; amount: number; count: number; color: string }
  >();

  for (const exp of scoped) {
    const key = `${exp.type}:${exp.categoryId || exp.categoryName}`;
    const cat = categoryMap.get(exp.categoryId);
    const name = cat?.name ?? exp.categoryName ?? 'Uncategorized';
    const color = cat?.color ?? FALLBACK_COLOR;

    const existing = buckets.get(key);
    if (existing) {
      existing.amount += exp.amount;
      existing.count += 1;
    } else {
      buckets.set(key, {
        categoryId: exp.categoryId,
        name,
        type: exp.type,
        amount: exp.amount,
        count: 1,
        color,
      });
    }
  }

  return Array.from(buckets.values())
    .map((item) => ({
      ...item,
      amount: round2(item.amount),
      percentage: total > 0 ? Math.round((item.amount / total) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export function computeMonthlyTrend(
  expenses: Expense[],
  endMonthKey: string,
  monthsCount = 6
): MonthlyTrendPoint[] {
  const keys: string[] = [];
  for (let i = monthsCount - 1; i >= 0; i--) {
    keys.push(shiftMonthKey(endMonthKey, -i));
  }

  const byMonth = new Map<string, { family: number; personal: number }>();
  for (const k of keys) {
    byMonth.set(k, { family: 0, personal: 0 });
  }

  for (const exp of expenses) {
    const mk = exp.date.slice(0, 7);
    const bucket = byMonth.get(mk);
    if (!bucket) continue;
    if (exp.type === 'family') bucket.family += exp.amount;
    else bucket.personal += exp.amount;
  }

  return keys.map((monthKey) => {
    const b = byMonth.get(monthKey) ?? { family: 0, personal: 0 };
    const family = round2(b.family);
    const personal = round2(b.personal);
    return {
      monthKey,
      label: formatMonthLabel(monthKey, true),
      fullLabel: formatMonthLabel(monthKey),
      family,
      personal,
      total: round2(family + personal),
    };
  });
}

export function sortExpensesNewestFirst(expenses: Expense[]): Expense[] {
  return [...expenses].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function groupExpensesByDate(
  expenses: Expense[]
): Array<{ date: string; total: number; items: Expense[] }> {
  const sorted = sortExpensesNewestFirst(expenses);
  const groups = new Map<string, { date: string; total: number; items: Expense[] }>();

  for (const exp of sorted) {
    const existing = groups.get(exp.date);
    if (existing) {
      existing.items.push(exp);
      existing.total = round2(existing.total + exp.amount);
    } else {
      groups.set(exp.date, {
        date: exp.date,
        total: round2(exp.amount),
        items: [exp],
      });
    }
  }

  return Array.from(groups.values());
}

export function getAvailableMonths(expenses: Expense[], currentMonthKey: string): string[] {
  const set = new Set<string>([currentMonthKey]);
  for (const e of expenses) {
    if (e.date && e.date.length >= 7) {
      set.add(e.date.slice(0, 7));
    }
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
