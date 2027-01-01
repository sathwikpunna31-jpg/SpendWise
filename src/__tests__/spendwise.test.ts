import { describe, expect, it } from 'vitest';
import type { Category, Expense } from '../types';
import {
  computeCategoryBreakdown,
  computeMonthlyTrend,
  computeTotals,
  filterExpensesByMonth,
  filterExpensesByScope,
  groupExpensesByDate,
} from '../utils/analytics';
import { validateBackupPayload } from '../utils/backup';
import { buildShareSummaryText, buildWhatsAppUrl } from '../utils/export';
import {
  formatDateHeading,
  formatINR,
  formatMonthLabel,
  getTodayISO,
  shiftMonthKey,
} from '../utils/format';

const sampleCategories: Category[] = [
  { id: 'fam-1', name: 'Groceries', type: 'family', color: '#10b981', createdAt: '2027-01-01T00:00:00Z' },
  { id: 'fam-2', name: 'Utilities', type: 'family', color: '#06b6d4', createdAt: '2027-01-01T00:00:00Z' },
  { id: 'per-1', name: 'Coffee', type: 'personal', color: '#f59e0b', createdAt: '2027-01-01T00:00:00Z' },
  { id: 'per-2', name: 'Shopping', type: 'personal', color: '#ec4899', createdAt: '2027-01-01T00:00:00Z' },
];

const sampleExpenses: Expense[] = [
  {
    id: 'e1',
    amount: 2500,
    type: 'family',
    categoryId: 'fam-1',
    categoryName: 'Groceries',
    description: 'DMart monthly run',
    date: '2027-01-02',
    paymentMethod: 'UPI',
    createdAt: '2027-01-02T10:00:00Z',
    updatedAt: '2027-01-02T10:00:00Z',
  },
  {
    id: 'e2',
    amount: 1200.5,
    type: 'family',
    categoryId: 'fam-2',
    categoryName: 'Utilities',
    description: 'Electricity bill',
    date: '2027-01-01',
    paymentMethod: 'Bank Transfer',
    createdAt: '2027-01-01T09:00:00Z',
    updatedAt: '2027-01-01T09:00:00Z',
  },
  {
    id: 'e3',
    amount: 350,
    type: 'personal',
    categoryId: 'per-1',
    categoryName: 'Coffee',
    description: 'Cold brew with friend',
    date: '2027-01-02',
    paymentMethod: 'UPI',
    createdAt: '2027-01-02T16:00:00Z',
    updatedAt: '2027-01-02T16:00:00Z',
  },
  {
    id: 'e4',
    amount: 4000,
    type: 'personal',
    categoryId: 'per-2',
    categoryName: 'Shopping',
    description: 'Running shoes',
    date: '2026-12-20',
    paymentMethod: 'Card',
    createdAt: '2026-12-20T18:00:00Z',
    updatedAt: '2026-12-20T18:00:00Z',
  },
];

describe('format utilities', () => {
  it('formats INR with Indian numbering', () => {
    expect(formatINR(125000)).toBe('₹1,25,000');
    expect(formatINR(450.5)).toBe('₹450.5');
    expect(formatINR(0)).toBe('₹0');
  });

  it('formats compact INR values for charts', () => {
    expect(formatINR(5000, { compact: true })).toBe('₹5k');
    expect(formatINR(250000, { compact: true })).toBe('₹2.5L');
  });

  it('shifts month keys accurately across year boundary', () => {
    expect(shiftMonthKey('2027-01', -1)).toBe('2026-12');
    expect(shiftMonthKey('2026-12', 1)).toBe('2027-01');
    expect(formatMonthLabel('2027-01')).toContain('January');
  });

  it('formats Today and Yesterday headings', () => {
    expect(formatDateHeading('2027-01-02', '2027-01-02')).toBe('Today');
    expect(formatDateHeading('2027-01-01', '2027-01-02')).toBe('Yesterday');
  });

  it('returns device local YYYY-MM-DD date string', () => {
    const dt = new Date(2027, 0, 5, 23, 55, 0);
    expect(getTodayISO(dt)).toBe('2027-01-05');
  });
});

describe('analytics and Family vs Personal separation', () => {
  it('filters by month and separates totals accurately', () => {
    const jan = filterExpensesByMonth(sampleExpenses, '2027-01');
    expect(jan).toHaveLength(3);

    const totals = computeTotals(jan);
    expect(totals.family).toBe(3700.5);
    expect(totals.personal).toBe(350);
    expect(totals.total).toBe(4050.5);
    expect(totals.familyCount).toBe(2);
    expect(totals.personalCount).toBe(1);
  });

  it('computes category breakdown sorted by amount descending', () => {
    const jan = filterExpensesByMonth(sampleExpenses, '2027-01');
    const familyBreakdown = computeCategoryBreakdown(jan, sampleCategories, 'family');
    expect(familyBreakdown).toHaveLength(2);
    expect(familyBreakdown[0].name).toBe('Groceries');
    expect(familyBreakdown[0].amount).toBe(2500);
    expect(familyBreakdown[1].name).toBe('Utilities');
    expect(familyBreakdown[0].percentage + familyBreakdown[1].percentage).toBeCloseTo(100, 0);
  });

  it('computes 6-month trend ending on selected month', () => {
    const trend = computeMonthlyTrend(sampleExpenses, '2027-01', 6);
    expect(trend).toHaveLength(6);
    expect(trend[4].monthKey).toBe('2026-12');
    expect(trend[4].personal).toBe(4000);
    expect(trend[4].family).toBe(0);
    expect(trend[5].monthKey).toBe('2027-01');
    expect(trend[5].family).toBe(3700.5);
    expect(trend[5].personal).toBe(350);
  });

  it('groups expenses by date newest first with daily subtotals', () => {
    const jan = filterExpensesByMonth(sampleExpenses, '2027-01');
    const grouped = groupExpensesByDate(jan);
    expect(grouped).toHaveLength(2);
    expect(grouped[0].date).toBe('2027-01-02');
    expect(grouped[0].total).toBe(2850);
    expect(grouped[0].items[0].id).toBe('e3'); // newer createdAt
    expect(grouped[1].date).toBe('2027-01-01');
    expect(grouped[1].total).toBe(1200.5);
  });

  it('filters scopes cleanly', () => {
    expect(filterExpensesByScope(sampleExpenses, 'family')).toHaveLength(2);
    expect(filterExpensesByScope(sampleExpenses, 'personal')).toHaveLength(2);
    expect(filterExpensesByScope(sampleExpenses, 'all')).toHaveLength(4);
  });
});

describe('sharing text generation', () => {
  it('builds a clean WhatsApp family summary without leaking personal expenses', () => {
    const text = buildShareSummaryText({
      expenses: sampleExpenses,
      categories: sampleCategories,
      monthKey: '2027-01',
      scope: 'family',
    });
    expect(text).toContain('Family Expense Summary');
    expect(text).toContain('DMart monthly run');
    expect(text).toContain('Electricity bill');
    expect(text).not.toContain('Cold brew');
    expect(buildWhatsAppUrl(text)).toMatch(/^https:\/\/wa\.me\/\?text=/);
  });

  it('builds a personal summary without leaking family expenses', () => {
    const text = buildShareSummaryText({
      expenses: sampleExpenses,
      categories: sampleCategories,
      monthKey: '2027-01',
      scope: 'personal',
    });
    expect(text).toContain('Personal Expense Summary');
    expect(text).toContain('Cold brew');
    expect(text).not.toContain('DMart monthly run');
  });

  it('uses category name in share summary when description is empty', () => {
    const noDescExpense: Expense = {
      id: 'e-empty-desc',
      amount: 600,
      type: 'family',
      categoryId: 'fam-1',
      categoryName: 'Groceries',
      description: '',
      date: '2027-01-03',
      createdAt: '2027-01-03T10:00:00Z',
      updatedAt: '2027-01-03T10:00:00Z',
    };
    const text = buildShareSummaryText({
      expenses: [noDescExpense],
      categories: sampleCategories,
      monthKey: '2027-01',
      scope: 'family',
    });
    expect(text).toContain('3 Jan — Groceries: ₹600');
  });
});

describe('backup validation', () => {
  it('accepts a valid SpendWise backup payload', () => {
    const valid = validateBackupPayload({
      app: 'SpendWise',
      version: 1,
      exportedAt: '2027-01-02T00:00:00Z',
      categories: sampleCategories,
      expenses: sampleExpenses,
      settings: { theme: 'dark' },
    });
    expect(valid.expenses).toHaveLength(4);
    expect(valid.categories).toHaveLength(4);
  });

  it('rejects unrelated or malformed JSON payloads', () => {
    expect(() => validateBackupPayload({ app: 'OtherApp' })).toThrow();
    expect(() => validateBackupPayload({ app: 'SpendWise', categories: 'bad', expenses: [] })).toThrow();
    expect(() =>
      validateBackupPayload({
        app: 'SpendWise',
        categories: [],
        expenses: [{ id: 'bad', amount: -10, type: 'family', date: '2027-01-01' }],
      })
    ).toThrow();
  });
});
