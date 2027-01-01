import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';

const PORT = process.env.PORT || 4000;
const MONGODB_URI = process.env.MONGODB_URI;
const API_SECRET = (process.env.API_SECRET || '').trim();
const CORS_ORIGIN = process.env.CORS_ORIGIN || '';

if (!MONGODB_URI) {
  console.error('Missing MONGODB_URI environment variable.');
  process.exit(1);
}

// --- Mongoose Models ---
const expenseSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    type: { type: String, enum: ['family', 'personal'], required: true, index: true },
    categoryId: { type: String, default: '' },
    categoryName: { type: String, default: 'Uncategorized' },
    description: { type: String, required: true },
    date: { type: String, required: true, index: true },
    paymentMethod: { type: String, default: undefined },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  { versionKey: false }
);

const categorySchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    type: { type: String, enum: ['family', 'personal'], required: true, index: true },
    color: { type: String, default: '#10b981' },
    createdAt: { type: String, required: true },
  },
  { versionKey: false }
);

const settingSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    currency: { type: String, default: 'INR' },
    theme: { type: String, enum: ['light', 'dark', 'system'], default: 'light' },
    lastUsedType: { type: String, enum: ['family', 'personal'], default: 'personal' },
    onboardingSeeded: { type: Boolean, default: true },
  },
  { versionKey: false }
);

const Expense = mongoose.model('Expense', expenseSchema);
const Category = mongoose.model('Category', categorySchema);
const Setting = mongoose.model('Setting', settingSchema);

const DEFAULT_SETTINGS = {
  id: 'app-settings',
  currency: 'INR',
  theme: 'light',
  lastUsedType: 'personal',
  onboardingSeeded: true,
};

// --- Express App ---
const app = express();
app.use(express.json({ limit: '5mb' }));

const defaultAllowedOrigins = [
  'http://localhost:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
];

const configuredOrigins = CORS_ORIGIN
  ? CORS_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean)
  : [];

const allowedOrigins = new Set([...defaultAllowedOrigins, ...configuredOrigins]);

app.use(
  cors({
    origin(origin, cb) {
      if (!origin) return cb(null, true);
      if (configuredOrigins.length === 0 || allowedOrigins.has(origin) || origin.endsWith('.vercel.app')) {
        return cb(null, true);
      }
      return cb(new Error('CORS origin not allowed'));
    },
    credentials: false,
    allowedHeaders: ['Content-Type', 'x-api-key'],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  })
);

// Health check (unauthenticated)
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
  });
});

// Simple single-user API secret check for all /api routes when API_SECRET is configured
app.use('/api', (req, res, next) => {
  if (!API_SECRET) return next();
  const provided = String(req.headers['x-api-key'] || '').trim();
  if (provided !== API_SECRET) {
    return res.status(401).json({ error: 'Unauthorized: invalid API key.' });
  }
  return next();
});

// Load entire dataset
app.get('/api/data', async (_req, res, next) => {
  try {
    const [expenses, categories, settingsDoc] = await Promise.all([
      Expense.find({}, { _id: 0 }).lean(),
      Category.find({}, { _id: 0 }).lean(),
      Setting.findOne({ id: 'app-settings' }, { _id: 0 }).lean(),
    ]);
    res.json({
      expenses,
      categories,
      settings: settingsDoc || DEFAULT_SETTINGS,
    });
  } catch (err) {
    next(err);
  }
});

// Upsert expense
app.put('/api/expenses/:id', async (req, res, next) => {
  try {
    const id = req.params.id;
    const body = req.body || {};
    const doc = {
      id,
      amount: Number(body.amount),
      type: body.type,
      categoryId: body.categoryId || '',
      categoryName: body.categoryName || 'Uncategorized',
      description: String(body.description || '').trim(),
      date: String(body.date || ''),
      paymentMethod: body.paymentMethod || undefined,
      createdAt: body.createdAt || new Date().toISOString(),
      updatedAt: body.updatedAt || new Date().toISOString(),
    };
    const saved = await Expense.findOneAndUpdate(
      { id },
      { $set: doc },
      { upsert: true, new: true, runValidators: true, projection: { _id: 0 } }
    ).lean();
    res.json(saved);
  } catch (err) {
    next(err);
  }
});

// Delete expense
app.delete('/api/expenses/:id', async (req, res, next) => {
  try {
    await Expense.deleteOne({ id: req.params.id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Upsert category
app.put('/api/categories/:id', async (req, res, next) => {
  try {
    const id = req.params.id;
    const body = req.body || {};
    const doc = {
      id,
      name: String(body.name || '').trim(),
      type: body.type,
      color: body.color || '#10b981',
      createdAt: body.createdAt || new Date().toISOString(),
    };
    const saved = await Category.findOneAndUpdate(
      { id },
      { $set: doc },
      { upsert: true, new: true, runValidators: true, projection: { _id: 0 } }
    ).lean();
    res.json(saved);
  } catch (err) {
    next(err);
  }
});

// Rename category + update linked expenses atomically
app.patch('/api/categories/:id', async (req, res, next) => {
  try {
    const id = req.params.id;
    const name = String(req.body?.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Category name is required.' });
    const updated = await Category.findOneAndUpdate(
      { id },
      { $set: { name } },
      { new: true, projection: { _id: 0 } }
    ).lean();
    if (!updated) return res.status(404).json({ error: 'Category not found.' });
    await Expense.updateMany(
      { categoryId: id },
      { $set: { categoryName: name, updatedAt: new Date().toISOString() } }
    );
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// Delete category
app.delete('/api/categories/:id', async (req, res, next) => {
  try {
    await Category.deleteOne({ id: req.params.id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Update settings
app.put('/api/settings', async (req, res, next) => {
  try {
    const body = req.body || {};
    const doc = {
      id: 'app-settings',
      currency: 'INR',
      theme: body.theme || 'light',
      lastUsedType: body.lastUsedType || 'personal',
      onboardingSeeded: true,
    };
    const saved = await Setting.findOneAndUpdate(
      { id: 'app-settings' },
      { $set: doc },
      { upsert: true, new: true, projection: { _id: 0 } }
    ).lean();
    res.json(saved);
  } catch (err) {
    next(err);
  }
});

// Bulk restore / initial upload from local IndexedDB
app.post('/api/sync/restore', async (req, res, next) => {
  try {
    const { expenses = [], categories = [], settings = null, mode = 'replace' } = req.body || {};

    if (mode === 'replace') {
      await Promise.all([Expense.deleteMany({}), Category.deleteMany({})]);
    }

    if (Array.isArray(categories) && categories.length > 0) {
      await Category.bulkWrite(
        categories.map((c) => ({
          updateOne: { filter: { id: c.id }, update: { $set: c }, upsert: true },
        }))
      );
    }

    if (Array.isArray(expenses) && expenses.length > 0) {
      await Expense.bulkWrite(
        expenses.map((e) => ({
          updateOne: { filter: { id: e.id }, update: { $set: e }, upsert: true },
        }))
      );
    }

    if (settings) {
      await Setting.findOneAndUpdate(
        { id: 'app-settings' },
        {
          $set: {
            id: 'app-settings',
            currency: 'INR',
            theme: settings.theme || 'light',
            lastUsedType: settings.lastUsedType || 'personal',
            onboardingSeeded: true,
          },
        },
        { upsert: true }
      );
    }

    res.json({
      ok: true,
      expensesCount: await Expense.countDocuments(),
      categoriesCount: await Category.countDocuments(),
    });
  } catch (err) {
    next(err);
  }
});

// Clear expenses (optionally reset categories)
app.post('/api/data/clear', async (req, res, next) => {
  try {
    const { resetCategories = false, defaultCategories = [] } = req.body || {};
    await Expense.deleteMany({});
    if (resetCategories) {
      await Category.deleteMany({});
      if (Array.isArray(defaultCategories) && defaultCategories.length > 0) {
        await Category.insertMany(defaultCategories);
      }
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Error handler
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

async function start() {
  await mongoose.connect(MONGODB_URI);
  console.log('Connected to MongoDB Atlas.');
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SpendWise API listening on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
