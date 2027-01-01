import type { BackupPayload, Category, Expense, ExpenseType, PaymentMethod } from '../types';
import { PAYMENT_METHODS } from '../types';

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function isExpenseType(val: unknown): val is ExpenseType {
  return val === 'family' || val === 'personal';
}

function isPaymentMethod(val: unknown): val is PaymentMethod {
  return typeof val === 'string' && (PAYMENT_METHODS as string[]).includes(val);
}

export function validateBackupPayload(raw: unknown): BackupPayload {
  if (!isRecord(raw)) {
    throw new Error('Invalid backup file: expected a JSON object.');
  }

  if (raw.app !== 'SpendWise') {
    throw new Error('This file is not a valid SpendWise backup.');
  }

  if (!Array.isArray(raw.categories) || !Array.isArray(raw.expenses)) {
    throw new Error('Invalid backup file: missing categories or expenses list.');
  }

  const categories: Category[] = raw.categories.map((item, idx) => {
    if (!isRecord(item)) {
      throw new Error(`Invalid category at position ${idx + 1}.`);
    }
    if (typeof item.id !== 'string' || typeof item.name !== 'string' || !isExpenseType(item.type)) {
      throw new Error(`Malformed category entry at position ${idx + 1}.`);
    }
    return {
      id: item.id,
      name: item.name.trim(),
      type: item.type,
      color: typeof item.color === 'string' ? item.color : '#10b981',
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
    };
  });

  const expenses: Expense[] = raw.expenses.map((item, idx) => {
    if (!isRecord(item)) {
      throw new Error(`Invalid expense at position ${idx + 1}.`);
    }
    if (
      typeof item.id !== 'string' ||
      typeof item.amount !== 'number' ||
      !Number.isFinite(item.amount) ||
      item.amount < 0 ||
      !isExpenseType(item.type) ||
      typeof item.date !== 'string'
    ) {
      throw new Error(`Malformed expense entry at position ${idx + 1}.`);
    }

    return {
      id: item.id,
      amount: item.amount,
      type: item.type,
      categoryId: typeof item.categoryId === 'string' ? item.categoryId : '',
      categoryName: typeof item.categoryName === 'string' ? item.categoryName : 'Uncategorized',
      description: typeof item.description === 'string' ? item.description : '',
      date: item.date,
      paymentMethod: isPaymentMethod(item.paymentMethod) ? item.paymentMethod : undefined,
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
      updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
    };
  });

  return {
    app: 'SpendWise',
    version: typeof raw.version === 'number' ? raw.version : 1,
    exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : new Date().toISOString(),
    categories,
    expenses,
    settings: isRecord(raw.settings) ? raw.settings : {},
  };
}

export function downloadJsonFile(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
