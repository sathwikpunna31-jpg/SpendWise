import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { AppSettings, BackupPayload, Category, Expense, ExpenseType } from '../types';
import { generateId } from '../utils/format';
import {
  fetchCloudData,
  isCloudConfigured,
  patchCategoryName,
  pushCategory,
  pushClear,
  pushExpense,
  pushRestore,
  pushSettings,
  removeCategory,
  removeExpense,
} from './cloudSync';

export const DB_NAME = 'spendwise-db';
export const DB_VERSION = 1;

export const CATEGORY_COLORS = [
  '#10b981', // emerald
  '#0d9488', // teal
  '#06b6d4', // cyan
  '#0ea5e9', // sky
  '#6366f1', // indigo
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#f59e0b', // amber
  '#f97316', // orange
  '#ef4444', // rose
  '#64748b', // slate
];

export const DEFAULT_FAMILY_CATEGORIES: Array<{ name: string; color: string }> = [
  { name: 'Groceries', color: '#10b981' },
  { name: 'Rent & Bills', color: '#0d9488' },
  { name: 'Utilities', color: '#06b6d4' },
  { name: 'Healthcare', color: '#ef4444' },
  { name: 'Dining Out', color: '#f59e0b' },
  { name: 'Household', color: '#6366f1' },
  { name: 'Education', color: '#8b5cf6' },
  { name: 'Travel', color: '#0ea5e9' },
];

export const DEFAULT_PERSONAL_CATEGORIES: Array<{ name: string; color: string }> = [
  { name: 'Food & Coffee', color: '#f59e0b' },
  { name: 'Transport', color: '#0ea5e9' },
  { name: 'Shopping', color: '#ec4899' },
  { name: 'Subscriptions', color: '#8b5cf6' },
  { name: 'Fitness', color: '#10b981' },
  { name: 'Entertainment', color: '#f97316' },
  { name: 'Self-Care', color: '#0d9488' },
  { name: 'Misc', color: '#64748b' },
];

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'app-settings',
  currency: 'INR',
  theme: 'light',
  lastUsedType: 'personal',
  onboardingSeeded: false,
};

interface SpendWiseDB extends DBSchema {
  expenses: {
    key: string;
    value: Expense;
    indexes: {
      'by-date': string;
      'by-type': ExpenseType;
      'by-category': string;
    };
  };
  categories: {
    key: string;
    value: Category;
    indexes: {
      'by-type': ExpenseType;
    };
  };
  settings: {
    key: string;
    value: AppSettings;
  };
}

let dbPromise: Promise<IDBPDatabase<SpendWiseDB>> | null = null;

function buildDefaultCategories(): Category[] {
  const now = new Date().toISOString();
  const fam = DEFAULT_FAMILY_CATEGORIES.map((c, idx) => ({
    id: `fam-default-${idx + 1}`,
    name: c.name,
    type: 'family' as const,
    color: c.color,
    createdAt: now,
  }));
  const per = DEFAULT_PERSONAL_CATEGORIES.map((c, idx) => ({
    id: `per-default-${idx + 1}`,
    name: c.name,
    type: 'personal' as const,
    color: c.color,
    createdAt: now,
  }));
  return [...fam, ...per];
}

export function getDB(): Promise<IDBPDatabase<SpendWiseDB>> {
  if (!dbPromise) {
    dbPromise = openDB<SpendWiseDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('expenses')) {
          const expStore = db.createObjectStore('expenses', { keyPath: 'id' });
          expStore.createIndex('by-date', 'date');
          expStore.createIndex('by-type', 'type');
          expStore.createIndex('by-category', 'categoryId');
        }
        if (!db.objectStoreNames.contains('categories')) {
          const catStore = db.createObjectStore('categories', { keyPath: 'id' });
          catStore.createIndex('by-type', 'type');
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
      const already = await navigator.storage.persisted();
      if (already) return true;
      return await navigator.storage.persist();
    }
  } catch {
    // Ignore unsupported environments
  }
  return false;
}

export async function checkStoragePersisted(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persisted) {
      return await navigator.storage.persisted();
    }
  } catch {
    // Ignore
  }
  return false;
}

export async function loadAllData(): Promise<{
  expenses: Expense[];
  categories: Category[];
  settings: AppSettings;
}> {
  const db = await getDB();
  const tx = db.transaction(['expenses', 'categories', 'settings'], 'readwrite');

  let settings = await tx.objectStore('settings').get('app-settings');
  let categories = await tx.objectStore('categories').getAll();
  const expenses = await tx.objectStore('expenses').getAll();

  if (!settings) {
    settings = { ...DEFAULT_SETTINGS };
  }

  if (!settings.onboardingSeeded && categories.length === 0) {
    const defaults = buildDefaultCategories();
    for (const cat of defaults) {
      await tx.objectStore('categories').put(cat);
    }
    categories = defaults;
    settings = { ...settings, onboardingSeeded: true };
    await tx.objectStore('settings').put(settings);
  } else if (!settings.onboardingSeeded) {
    settings = { ...settings, onboardingSeeded: true };
    await tx.objectStore('settings').put(settings);
  }

  await tx.done;

  categories.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.name.localeCompare(b.name));

  return { expenses, categories, settings };
}

export async function saveExpense(expense: Expense): Promise<Expense> {
  const db = await getDB();
  await db.put('expenses', expense);
  if (isCloudConfigured()) {
    void pushExpense(expense).catch((err) => console.warn('Cloud expense sync failed:', err));
  }
  return expense;
}

export async function deleteExpense(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('expenses', id);
  if (isCloudConfigured()) {
    void removeExpense(id).catch((err) => console.warn('Cloud delete sync failed:', err));
  }
}

export async function addCategory(
  name: string,
  type: ExpenseType,
  color?: string
): Promise<Category> {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new Error('Category name cannot be empty.');
  }

  const db = await getDB();
  const existing = await db.getAllFromIndex('categories', 'by-type', type);
  const dup = existing.find((c) => c.name.toLowerCase() === trimmed.toLowerCase());
  if (dup) {
    throw new Error(`"${trimmed}" already exists in ${type === 'family' ? 'Family' : 'Personal'}.`);
  }

  const paletteColor = color ?? CATEGORY_COLORS[existing.length % CATEGORY_COLORS.length];
  const category: Category = {
    id: generateId(),
    name: trimmed,
    type,
    color: paletteColor,
    createdAt: new Date().toISOString(),
  };

  await db.put('categories', category);
  if (isCloudConfigured()) {
    void pushCategory(category).catch((err) => console.warn('Cloud category sync failed:', err));
  }
  return category;
}

export async function renameCategory(id: string, newName: string): Promise<Category> {
  const trimmed = newName.trim();
  if (!trimmed) {
    throw new Error('Category name cannot be empty.');
  }

  const db = await getDB();
  const tx = db.transaction(['categories', 'expenses'], 'readwrite');
  const cat = await tx.objectStore('categories').get(id);
  if (!cat) {
    await tx.done;
    throw new Error('Category not found.');
  }

  const siblings = await tx.objectStore('categories').index('by-type').getAll(cat.type);
  const dup = siblings.find(
    (c) => c.id !== id && c.name.toLowerCase() === trimmed.toLowerCase()
  );
  if (dup) {
    await tx.done;
    throw new Error(`"${trimmed}" already exists in ${cat.type === 'family' ? 'Family' : 'Personal'}.`);
  }

  const updated: Category = { ...cat, name: trimmed };
  await tx.objectStore('categories').put(updated);

  // Keep categoryName snapshot in sync on all matching expenses
  const linked = await tx.objectStore('expenses').index('by-category').getAll(id);
  for (const exp of linked) {
    await tx.objectStore('expenses').put({
      ...exp,
      categoryName: trimmed,
      updatedAt: new Date().toISOString(),
    });
  }

  await tx.done;
  if (isCloudConfigured()) {
    void patchCategoryName(id, trimmed).catch((err) => console.warn('Cloud rename sync failed:', err));
  }
  return updated;
}

export async function deleteCategory(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('categories', id);
  if (isCloudConfigured()) {
    void removeCategory(id).catch((err) => console.warn('Cloud delete category sync failed:', err));
  }
}

export async function updateSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const db = await getDB();
  const current = (await db.get('settings', 'app-settings')) ?? { ...DEFAULT_SETTINGS };
  const updated: AppSettings = {
    ...current,
    ...patch,
    id: 'app-settings',
    currency: 'INR',
  };
  await db.put('settings', updated);
  if (isCloudConfigured()) {
    void pushSettings(updated).catch((err) => console.warn('Cloud settings sync failed:', err));
  }
  return updated;
}

export async function buildBackupPayload(): Promise<BackupPayload> {
  const { expenses, categories, settings } = await loadAllData();
  return {
    app: 'SpendWise',
    version: 1,
    exportedAt: new Date().toISOString(),
    categories,
    expenses,
    settings,
  };
}

export async function restoreBackupPayload(
  payload: BackupPayload,
  mode: 'replace' | 'merge' = 'replace'
): Promise<{ expensesCount: number; categoriesCount: number }> {
  const db = await getDB();
  const tx = db.transaction(['expenses', 'categories', 'settings'], 'readwrite');

  if (mode === 'replace') {
    await tx.objectStore('expenses').clear();
    await tx.objectStore('categories').clear();
  }

  for (const cat of payload.categories) {
    await tx.objectStore('categories').put(cat);
  }

  for (const exp of payload.expenses) {
    await tx.objectStore('expenses').put(exp);
  }

  const currentSettings =
    (await tx.objectStore('settings').get('app-settings')) ?? { ...DEFAULT_SETTINGS };
  const mergedSettings: AppSettings = {
    ...currentSettings,
    ...(payload.settings ?? {}),
    id: 'app-settings',
    currency: 'INR',
    onboardingSeeded: true,
  };
  await tx.objectStore('settings').put(mergedSettings);

  await tx.done;

  const totalExpenses = await db.count('expenses');
  const totalCategories = await db.count('categories');
  if (isCloudConfigured()) {
    void pushRestore(payload, mode).catch((err) => console.warn('Cloud restore sync failed:', err));
  }
  return { expensesCount: totalExpenses, categoriesCount: totalCategories };
}

export async function clearAllData(resetCategories = false): Promise<{
  expenses: Expense[];
  categories: Category[];
  settings: AppSettings;
}> {
  const db = await getDB();
  const tx = db.transaction(['expenses', 'categories', 'settings'], 'readwrite');
  await tx.objectStore('expenses').clear();

  let categories: Category[];
  if (resetCategories) {
    await tx.objectStore('categories').clear();
    categories = buildDefaultCategories();
    for (const c of categories) {
      await tx.objectStore('categories').put(c);
    }
  } else {
    categories = await tx.objectStore('categories').getAll();
  }

  const currentSettings =
    (await tx.objectStore('settings').get('app-settings')) ?? { ...DEFAULT_SETTINGS };
  const updatedSettings: AppSettings = {
    ...currentSettings,
    id: 'app-settings',
    currency: 'INR',
    onboardingSeeded: true,
  };
  await tx.objectStore('settings').put(updatedSettings);
  await tx.done;

  if (isCloudConfigured()) {
    void pushClear(resetCategories, resetCategories ? categories : []).catch((err) =>
      console.warn('Cloud clear sync failed:', err)
    );
  }

  return { expenses: [], categories, settings: updatedSettings };
}

/**
 * Pulls latest data from MongoDB Atlas API into local IndexedDB.
 * If the cloud database is empty and local has data, pushes local data up once.
 */
export async function syncWithCloud(): Promise<{
  expenses: Expense[];
  categories: Category[];
  settings: AppSettings;
  synced: boolean;
}> {
  const local = await loadAllData();
  if (!isCloudConfigured()) {
    return { ...local, synced: false };
  }

  const cloud = await fetchCloudData();
  const cloudEmpty = cloud.expenses.length === 0 && cloud.categories.length === 0;
  const localHasData = local.expenses.length > 0 || local.categories.length > 0;

  if (cloudEmpty && localHasData) {
    await pushRestore(
      {
        app: 'SpendWise',
        version: 1,
        exportedAt: new Date().toISOString(),
        expenses: local.expenses,
        categories: local.categories,
        settings: local.settings,
      },
      'replace'
    );
    return { ...local, synced: true };
  }

  const db = await getDB();
  const tx = db.transaction(['expenses', 'categories', 'settings'], 'readwrite');
  await tx.objectStore('expenses').clear();
  await tx.objectStore('categories').clear();
  for (const c of cloud.categories) {
    await tx.objectStore('categories').put(c);
  }
  for (const e of cloud.expenses) {
    await tx.objectStore('expenses').put(e);
  }
  const mergedSettings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...(cloud.settings ?? {}),
    id: 'app-settings',
    currency: 'INR',
    onboardingSeeded: true,
  };
  await tx.objectStore('settings').put(mergedSettings);
  await tx.done;

  const sortedCategories = [...cloud.categories].sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || a.name.localeCompare(b.name)
  );

  return {
    expenses: cloud.expenses,
    categories: sortedCategories,
    settings: mergedSettings,
    synced: true,
  };
}
