import type { AppSettings, BackupPayload, Category, Expense } from '../types';

const API_URL = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const ENV_API_SECRET = (import.meta.env.VITE_API_SECRET || '').trim();
const LS_KEY = 'spendwise_api_key';

export function isCloudConfigured(): boolean {
  return API_URL.length > 0;
}

export function getCloudApiUrl(): string {
  return API_URL;
}

export function getApiSecret(): string {
  if (ENV_API_SECRET) return ENV_API_SECRET;
  try {
    return (localStorage.getItem(LS_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function setApiSecret(secret: string): void {
  try {
    const trimmed = secret.trim();
    if (trimmed) localStorage.setItem(LS_KEY, trimmed);
    else localStorage.removeItem(LS_KEY);
  } catch {
    // ignore storage errors
  }
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!API_URL) throw new Error('Cloud API URL not configured.');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init.headers as Record<string, string>) || {}),
  };
  const secret = getApiSecret();
  if (secret) headers['x-api-key'] = secret;

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers,
      signal: controller.signal,
    });
    if (!res.ok) {
      let msg = `API error ${res.status}`;
      try {
        const body = (await res.json()) as { error?: string };
        if (body.error) msg = body.error;
      } catch {
        // ignore JSON parse error
      }
      throw new Error(msg);
    }
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function fetchCloudData(): Promise<{
  expenses: Expense[];
  categories: Category[];
  settings: AppSettings;
}> {
  return apiFetch('/api/data', { method: 'GET' });
}

export async function pushExpense(expense: Expense): Promise<void> {
  if (!isCloudConfigured()) return;
  await apiFetch(`/api/expenses/${encodeURIComponent(expense.id)}`, {
    method: 'PUT',
    body: JSON.stringify(expense),
  });
}

export async function removeExpense(id: string): Promise<void> {
  if (!isCloudConfigured()) return;
  await apiFetch(`/api/expenses/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function pushCategory(category: Category): Promise<void> {
  if (!isCloudConfigured()) return;
  await apiFetch(`/api/categories/${encodeURIComponent(category.id)}`, {
    method: 'PUT',
    body: JSON.stringify(category),
  });
}

export async function patchCategoryName(id: string, name: string): Promise<void> {
  if (!isCloudConfigured()) return;
  await apiFetch(`/api/categories/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ name }),
  });
}

export async function removeCategory(id: string): Promise<void> {
  if (!isCloudConfigured()) return;
  await apiFetch(`/api/categories/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function pushSettings(settings: AppSettings): Promise<void> {
  if (!isCloudConfigured()) return;
  await apiFetch('/api/settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });
}

export async function pushRestore(
  payload: BackupPayload,
  mode: 'replace' | 'merge' = 'replace'
): Promise<void> {
  if (!isCloudConfigured()) return;
  await apiFetch('/api/sync/restore', {
    method: 'POST',
    body: JSON.stringify({
      expenses: payload.expenses,
      categories: payload.categories,
      settings: payload.settings,
      mode,
    }),
  });
}

export async function pushClear(
  resetCategories: boolean,
  defaultCategories: Category[]
): Promise<void> {
  if (!isCloudConfigured()) return;
  await apiFetch('/api/data/clear', {
    method: 'POST',
    body: JSON.stringify({ resetCategories, defaultCategories }),
  });
}
