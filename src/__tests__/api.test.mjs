import http from 'node:http';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';

// In-memory backing stores for Mongoose model methods
const expenseStore = new Map();
const categoryStore = new Map();
const settingStore = new Map();

function leanResult(value) {
  return {
    lean: async () => value,
  };
}

let server;
let baseUrl;
let apiModule;

beforeAll(async () => {
  process.env.MONGODB_URI = 'mongodb://localhost:27017/spendwise-test';
  process.env.API_SECRET = 'test-secret-123';

  vi.spyOn(mongoose, 'connect').mockImplementation(async () => {
    Object.defineProperty(mongoose.connection, 'readyState', {
      value: 1,
      configurable: true,
    });
    return mongoose;
  });

  apiModule = await import('../../api/index.js');
  const { Expense, Category, Setting } = apiModule;

  vi.spyOn(Expense, 'find').mockImplementation(() => leanResult(Array.from(expenseStore.values())));
  vi.spyOn(Expense, 'findOneAndUpdate').mockImplementation((filter, update) => {
    const existing = expenseStore.get(filter.id) ?? {};
    const next = { ...existing, ...update.$set };
    expenseStore.set(filter.id, next);
    return leanResult(next);
  });
  vi.spyOn(Expense, 'deleteOne').mockImplementation(async (filter) => {
    expenseStore.delete(filter.id);
    return { deletedCount: 1 };
  });
  vi.spyOn(Expense, 'deleteMany').mockImplementation(async () => {
    expenseStore.clear();
    return { deletedCount: 0 };
  });
  vi.spyOn(Expense, 'updateMany').mockImplementation(async (filter, update) => {
    for (const [k, v] of expenseStore.entries()) {
      if (v.categoryId === filter.categoryId) {
        expenseStore.set(k, { ...v, ...update.$set });
      }
    }
    return { modifiedCount: 1 };
  });
  vi.spyOn(Expense, 'bulkWrite').mockImplementation(async (ops) => {
    for (const op of ops) {
      const id = op.updateOne.filter.id;
      expenseStore.set(id, { ...expenseStore.get(id), ...op.updateOne.update.$set });
    }
    return { ok: 1 };
  });
  vi.spyOn(Expense, 'countDocuments').mockImplementation(async () => expenseStore.size);

  vi.spyOn(Category, 'find').mockImplementation(() => leanResult(Array.from(categoryStore.values())));
  vi.spyOn(Category, 'findOneAndUpdate').mockImplementation((filter, update, opts) => {
    const existing = categoryStore.get(filter.id);
    if (!existing && !opts?.upsert) return leanResult(null);
    const next = { ...(existing ?? {}), ...update.$set };
    categoryStore.set(filter.id, next);
    return leanResult(next);
  });
  vi.spyOn(Category, 'deleteOne').mockImplementation(async (filter) => {
    categoryStore.delete(filter.id);
    return { deletedCount: 1 };
  });
  vi.spyOn(Category, 'deleteMany').mockImplementation(async () => {
    categoryStore.clear();
    return { deletedCount: 0 };
  });
  vi.spyOn(Category, 'insertMany').mockImplementation(async (docs) => {
    for (const d of docs) categoryStore.set(String(d.id), d);
    return docs;
  });
  vi.spyOn(Category, 'bulkWrite').mockImplementation(async (ops) => {
    for (const op of ops) {
      const id = op.updateOne.filter.id;
      categoryStore.set(id, { ...categoryStore.get(id), ...op.updateOne.update.$set });
    }
    return { ok: 1 };
  });
  vi.spyOn(Category, 'countDocuments').mockImplementation(async () => categoryStore.size);

  vi.spyOn(Setting, 'findOne').mockImplementation((filter) =>
    leanResult(settingStore.get(filter.id) ?? null)
  );
  vi.spyOn(Setting, 'findOneAndUpdate').mockImplementation((filter, update) => {
    const next = { ...(settingStore.get(filter.id) ?? {}), ...update.$set };
    settingStore.set(filter.id, next);
    return leanResult(next);
  });

  server = http.createServer(apiModule.default).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

afterAll(async () => {
  if (server) {
    await new Promise((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
  vi.restoreAllMocks();
});

beforeEach(() => {
  expenseStore.clear();
  categoryStore.clear();
  settingStore.clear();
});

const authHeaders = {
  'Content-Type': 'application/json',
  'x-api-key': 'test-secret-123',
};

describe('Vercel serverless Express API (/api/index.js)', () => {
  it('responds ok on /api/health without auth and caches DB connection', async () => {
    const res1 = await fetch(`${baseUrl}/api/health`);
    const res2 = await fetch(`${baseUrl}/api/health`);
    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
    expect(await res1.json()).toEqual({ ok: true, db: 'connected' });
    expect(mongoose.connect).toHaveBeenCalledTimes(1);
  });

  it('rejects requests without valid x-api-key with 401', async () => {
    const res = await fetch(`${baseUrl}/api/data`);
    expect(res.status).toBe(401);

    const badKey = await fetch(`${baseUrl}/api/data`, {
      headers: { 'x-api-key': 'wrong-key' },
    });
    expect(badKey.status).toBe(401);
  });

  it('supports CORS for Vercel and Capacitor Android origins', async () => {
    for (const origin of [
      'capacitor://localhost',
      'https://localhost',
      'https://spendwise.vercel.app',
    ]) {
      const res = await fetch(`${baseUrl}/api/health`, {
        headers: { Origin: origin },
      });
      expect(res.status).toBe(200);
      expect(res.headers.get('access-control-allow-origin')).toBe(origin);
    }

    const blocked = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://evil-site.example' },
    });
    expect(blocked.status).toBe(403);
  });

  it('handles full expense CRUD including empty description and manual past date', async () => {
    const saveRes = await fetch(`${baseUrl}/api/expenses/exp-1`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({
        amount: 600,
        type: 'family',
        categoryId: 'cat-1',
        categoryName: 'Groceries',
        description: '',
        date: '2026-12-28',
        paymentMethod: 'UPI',
      }),
    });
    expect(saveRes.status).toBe(200);
    const saved = await saveRes.json();
    expect(saved.amount).toBe(600);
    expect(saved.description).toBe('');
    expect(saved.date).toBe('2026-12-28');

    const dataRes = await fetch(`${baseUrl}/api/data`, { headers: authHeaders });
    expect(dataRes.status).toBe(200);
    const data = await dataRes.json();
    expect(data.expenses).toHaveLength(1);
    expect(data.expenses[0].id).toBe('exp-1');

    const delRes = await fetch(`${baseUrl}/api/expenses/exp-1`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    expect(delRes.status).toBe(200);

    const afterDel = await (await fetch(`${baseUrl}/api/data`, { headers: authHeaders })).json();
    expect(afterDel.expenses).toHaveLength(0);
  });

  it('handles category create, atomic rename syncing expenses, and delete', async () => {
    const catRes = await fetch(`${baseUrl}/api/categories/cat-1`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ name: 'Milk', type: 'family', color: '#10b981' }),
    });
    expect(catRes.status).toBe(200);

    await fetch(`${baseUrl}/api/expenses/exp-2`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({
        amount: 120,
        type: 'family',
        categoryId: 'cat-1',
        categoryName: 'Milk',
        description: '',
        date: '2027-01-01',
      }),
    });

    const renameRes = await fetch(`${baseUrl}/api/categories/cat-1`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ name: 'Dairy & Milk' }),
    });
    expect(renameRes.status).toBe(200);

    const data = await (await fetch(`${baseUrl}/api/data`, { headers: authHeaders })).json();
    expect(data.categories[0].name).toBe('Dairy & Milk');
    expect(data.expenses[0].categoryName).toBe('Dairy & Milk');

    const delRes = await fetch(`${baseUrl}/api/categories/cat-1`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    expect(delRes.status).toBe(200);
  });

  it('handles settings update, bulk restore, and clear', async () => {
    const setRes = await fetch(`${baseUrl}/api/settings`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ theme: 'dark', lastUsedType: 'family' }),
    });
    expect(setRes.status).toBe(200);

    const restoreRes = await fetch(`${baseUrl}/api/sync/restore`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        mode: 'replace',
        categories: [{ id: 'c1', name: 'Food', type: 'personal', color: '#f59e0b', createdAt: '2027-01-01T00:00:00Z' }],
        expenses: [
          {
            id: 'e1',
            amount: 250,
            type: 'personal',
            categoryId: 'c1',
            categoryName: 'Food',
            description: 'Lunch',
            date: '2027-01-01',
            createdAt: '2027-01-01T00:00:00Z',
            updatedAt: '2027-01-01T00:00:00Z',
          },
        ],
      }),
    });
    expect(restoreRes.status).toBe(200);
    expect(await restoreRes.json()).toEqual({ ok: true, expensesCount: 1, categoriesCount: 1 });

    const clearRes = await fetch(`${baseUrl}/api/data/clear`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ resetCategories: false }),
    });
    expect(clearRes.status).toBe(200);

    const afterClear = await (await fetch(`${baseUrl}/api/data`, { headers: authHeaders })).json();
    expect(afterClear.expenses).toHaveLength(0);
    expect(afterClear.categories).toHaveLength(1);
  });

  it('rejects oversized restore payloads exceeding 4mb with 413', async () => {
    const huge = 'x'.repeat(4 * 1024 * 1024 + 512);
    const res = await fetch(`${baseUrl}/api/sync/restore`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ data: huge }),
    });
    expect(res.status).toBe(413);
  });
});
