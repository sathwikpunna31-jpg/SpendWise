export type ExpenseType = 'family' | 'personal';

export type PaymentMethod = 'UPI' | 'Cash' | 'Card' | 'Bank Transfer';

export const PAYMENT_METHODS: PaymentMethod[] = ['UPI', 'Cash', 'Card', 'Bank Transfer'];

export type ThemeMode = 'light' | 'dark' | 'system';

export type NavTab = 'home' | 'transactions' | 'add' | 'summary' | 'settings';

export type SummaryScope = 'all' | 'family' | 'personal';

export interface Category {
  id: string;
  name: string;
  type: ExpenseType;
  color: string;
  createdAt: string;
}

export interface Expense {
  id: string;
  amount: number;
  type: ExpenseType;
  categoryId: string;
  categoryName: string;
  description: string;
  date: string; // YYYY-MM-DD (local)
  paymentMethod?: PaymentMethod;
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  id: 'app-settings';
  currency: 'INR';
  theme: ThemeMode;
  lastUsedType: ExpenseType;
  onboardingSeeded: boolean;
}

export interface BackupPayload {
  app: 'SpendWise';
  version: number;
  exportedAt: string;
  categories: Category[];
  expenses: Expense[];
  settings: Partial<AppSettings>;
}

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  type: ExpenseType;
  amount: number;
  count: number;
  percentage: number;
  color: string;
}

export interface MonthlyTrendPoint {
  monthKey: string; // YYYY-MM
  label: string; // e.g. Jan
  fullLabel: string; // e.g. January 2027
  family: number;
  personal: number;
  total: number;
}
