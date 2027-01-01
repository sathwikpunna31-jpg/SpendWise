import { useCallback, useEffect, useRef, useState } from 'react';
import {
  addCategory,
  clearAllData,
  DEFAULT_SETTINGS,
  deleteCategory,
  deleteExpense,
  loadAllData,
  renameCategory,
  requestPersistentStorage,
  restoreBackupPayload,
  saveExpense,
  syncWithCloud,
  updateSettings,
} from './db/storage';
import { isCloudConfigured } from './db/cloudSync';
import type {
  AppSettings,
  BackupPayload,
  Category,
  Expense,
  ExpenseType,
  NavTab,
  SummaryScope,
  ThemeMode,
} from './types';
import { getCurrentMonthKey } from './utils/format';
import { ExpenseFormView } from './components/ExpenseFormView';
import { HomeView } from './components/HomeView';
import { NavShell } from './components/NavShell';
import { SettingsView } from './components/SettingsView';
import { SummaryView } from './components/SummaryView';
import { Toast, type ToastState } from './components/Toast';
import { TransactionsView } from './components/TransactionsView';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function resolveTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'system') {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'light';
  }
  return mode;
}

export default function App() {
  const [loading, setLoading] = useState(true);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [isPersisted, setIsPersisted] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<'local' | 'syncing' | 'synced' | 'error'>(
    isCloudConfigured() ? 'syncing' : 'local'
  );

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey());
  const [txMonth, setTxMonth] = useState<string>(getCurrentMonthKey());
  const [txScope, setTxScope] = useState<SummaryScope>('all');
  const [addDefaultType, setAddDefaultType] = useState<ExpenseType>('personal');
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const installPromptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const [canInstallPwa, setCanInstallPwa] = useState(false);

  const [effectiveTheme, setEffectiveTheme] = useState<'light' | 'dark'>(() =>
    resolveTheme(DEFAULT_SETTINGS.theme)
  );

  const showToast = useCallback(
    (message: string, tone: 'success' | 'info' | 'error' = 'success', undoAction?: () => void) => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), message, tone, undoAction });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, undoAction ? 5000 : 2800);
    },
    []
  );

  // Hydrate database on startup
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await loadAllData();
        const persisted = await requestPersistentStorage();
        if (!active) return;
        setExpenses(data.expenses);
        setCategories(data.categories);
        setSettings(data.settings);
        setAddDefaultType(data.settings.lastUsedType ?? 'personal');
        setIsPersisted(persisted);
        if (active) setLoading(false);

        if (isCloudConfigured()) {
          setCloudStatus('syncing');
          try {
            const synced = await syncWithCloud();
            if (!active) return;
            setExpenses(synced.expenses);
            setCategories(synced.categories);
            setSettings(synced.settings);
            setAddDefaultType(synced.settings.lastUsedType ?? 'personal');
            setCloudStatus('synced');
          } catch (cloudErr) {
            console.warn('Cloud sync failed:', cloudErr);
            if (active) setCloudStatus('error');
          }
        }
      } catch (err) {
        console.error('Failed to load database:', err);
        showToast('Could not open local database', 'error');
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [showToast]);

  // Apply light/dark theme to <html>
  useEffect(() => {
    const apply = () => {
      const next = resolveTheme(settings.theme);
      setEffectiveTheme(next);
      document.documentElement.classList.toggle('dark', next === 'dark');
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute('content', next === 'dark' ? '#0b110f' : '#10b981');
      }
    };
    apply();

    if (settings.theme === 'system' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [settings.theme]);

  // Capture Android/desktop PWA install prompt
  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      installPromptRef.current = e as BeforeInstallPromptEvent;
      setCanInstallPwa(true);
    };
    const handleInstalled = () => {
      installPromptRef.current = null;
      setCanInstallPwa(false);
      showToast('SpendWise installed!');
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, [showToast]);

  const handleInstallPwa = async () => {
    const prompt = installPromptRef.current;
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === 'accepted') {
      installPromptRef.current = null;
      setCanInstallPwa(false);
    }
  };

  const handleSaveExpense = async (expense: Expense, isEdit: boolean) => {
    await saveExpense(expense);
    setExpenses((prev) => {
      const exists = prev.some((item) => item.id === expense.id);
      if (exists) {
        return prev.map((item) => (item.id === expense.id ? expense : item));
      }
      return [expense, ...prev];
    });

    if (expense.type !== settings.lastUsedType) {
      const updated = await updateSettings({ lastUsedType: expense.type });
      setSettings(updated);
      setAddDefaultType(expense.type);
    }

    const expMonth = expense.date.slice(0, 7);
    if (isEdit) {
      setEditingExpense(null);
      showToast('Expense updated');
    } else {
      setSelectedMonth(expMonth);
      setTxMonth(expMonth);
      setActiveTab('home');
      showToast(`${expense.type === 'family' ? 'Family' : 'Personal'} expense saved`);
    }
  };

  const handleDeleteExpense = async (expense: Expense) => {
    await deleteExpense(expense.id);
    setExpenses((prev) => prev.filter((item) => item.id !== expense.id));
    setEditingExpense(null);
    showToast('Expense deleted', 'info', () => {
      void (async () => {
        await saveExpense(expense);
        setExpenses((prev) => [expense, ...prev]);
        showToast('Expense restored');
      })();
    });
  };

  const handleAddCategory = async (name: string, type: ExpenseType, color?: string) => {
    const created = await addCategory(name, type, color);
    setCategories((prev) => [...prev, created]);
    showToast(`Added "${created.name}"`);
    return created;
  };

  const handleQuickAddCategory = async (name: string, type: ExpenseType) => {
    const created = await addCategory(name, type);
    setCategories((prev) => [...prev, created]);
    showToast(`Added "${created.name}"`);
    return created;
  };

  const handleRenameCategory = async (id: string, newName: string) => {
    const updated = await renameCategory(id, newName);
    setCategories((prev) => prev.map((c) => (c.id === id ? updated : c)));
    setExpenses((prev) =>
      prev.map((e) => (e.categoryId === id ? { ...e, categoryName: updated.name } : e))
    );
    showToast('Category renamed');
  };

  const handleDeleteCategory = async (id: string) => {
    await deleteCategory(id);
    setCategories((prev) => prev.filter((c) => c.id !== id));
    showToast('Category deleted', 'info');
  };

  const handleChangeTheme = async (theme: ThemeMode) => {
    const updated = await updateSettings({ theme });
    setSettings(updated);
  };

  const handleCycleTheme = () => {
    const next: ThemeMode = effectiveTheme === 'dark' ? 'light' : 'dark';
    void handleChangeTheme(next);
  };

  const handleRestoreBackup = async (payload: BackupPayload, mode: 'replace' | 'merge') => {
    await restoreBackupPayload(payload, mode);
    const fresh = await loadAllData();
    setExpenses(fresh.expenses);
    setCategories(fresh.categories);
    setSettings(fresh.settings);
  };

  const handleClearAllData = async (resetCategories: boolean) => {
    const fresh = await clearAllData(resetCategories);
    setExpenses(fresh.expenses);
    setCategories(fresh.categories);
    setSettings(fresh.settings);
    showToast(resetCategories ? 'App reset to defaults' : 'All expenses cleared', 'info');
  };

  const handleSyncCloudNow = async () => {
    if (!isCloudConfigured()) return;
    setCloudStatus('syncing');
    try {
      const synced = await syncWithCloud();
      setExpenses(synced.expenses);
      setCategories(synced.categories);
      setSettings(synced.settings);
      setAddDefaultType(synced.settings.lastUsedType ?? 'personal');
      setCloudStatus('synced');
      showToast('Synced with MongoDB Atlas');
    } catch (err) {
      setCloudStatus('error');
      showToast(err instanceof Error ? err.message : 'Cloud sync failed', 'error');
    }
  };

  const handleOpenTransactions = (filterType: 'all' | ExpenseType = 'all') => {
    setTxMonth(selectedMonth);
    setTxScope(filterType);
    setActiveTab('transactions');
  };

  const handleSelectMonthSynced = (monthKey: string) => {
    setSelectedMonth(monthKey);
    if (monthKey !== 'all') {
      setTxMonth(monthKey);
    }
  };

  if (loading) {
    return (
      <div className="min-h-dvh bg-[#f6f8f7] dark:bg-[#0b110f] flex flex-col items-center justify-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-emerald-500 flex items-center justify-center shadow-md shadow-emerald-500/25 animate-pulse">
          <span className="text-white font-display font-extrabold text-2xl leading-none">₹</span>
        </div>
        <span className="font-display font-semibold text-sm text-slate-500 dark:text-slate-400">
          Loading SpendWise...
        </span>
      </div>
    );
  }

  return (
    <>
      <NavShell
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setEditingExpense(null);
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        effectiveTheme={effectiveTheme}
        themeMode={settings.theme}
        onCycleTheme={handleCycleTheme}
      >
        {activeTab === 'home' && (
          <HomeView
            expenses={expenses}
            categories={categories}
            monthKey={selectedMonth}
            onChangeMonth={handleSelectMonthSynced}
            onAddExpense={(defaultType) => {
              if (defaultType) setAddDefaultType(defaultType);
              setActiveTab('add');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onEditExpense={(exp) => setEditingExpense(exp)}
            onOpenTransactions={handleOpenTransactions}
          />
        )}

        {activeTab === 'transactions' && (
          <TransactionsView
            expenses={expenses}
            categories={categories}
            monthKey={txMonth}
            onChangeMonth={(m) => {
              setTxMonth(m);
              if (m !== 'all') setSelectedMonth(m);
            }}
            scopeFilter={txScope}
            onChangeScopeFilter={setTxScope}
            onEditExpense={(exp) => setEditingExpense(exp)}
            onDeleteExpense={handleDeleteExpense}
          />
        )}

        {activeTab === 'add' && (
          <ExpenseFormView
            categories={categories}
            defaultType={addDefaultType}
            onSave={handleSaveExpense}
            onQuickAddCategory={handleQuickAddCategory}
          />
        )}

        {activeTab === 'summary' && (
          <SummaryView
            expenses={expenses}
            categories={categories}
            monthKey={selectedMonth}
            onChangeMonth={handleSelectMonthSynced}
            effectiveTheme={effectiveTheme}
            onNotify={(msg, tone) => showToast(msg, tone)}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            expenses={expenses}
            categories={categories}
            monthKey={selectedMonth}
            themeMode={settings.theme}
            isPersisted={isPersisted}
            cloudStatus={cloudStatus}
            onSyncCloud={handleSyncCloudNow}
            canInstallPwa={canInstallPwa}
            onInstallPwa={handleInstallPwa}
            onChangeTheme={handleChangeTheme}
            onAddCategory={async (name, type, color) => {
              await handleAddCategory(name, type, color);
            }}
            onRenameCategory={handleRenameCategory}
            onDeleteCategory={handleDeleteCategory}
            onRestoreBackup={handleRestoreBackup}
            onClearAllData={handleClearAllData}
            onNotify={(msg, tone) => showToast(msg, tone)}
          />
        )}
      </NavShell>

      {/* Edit Expense Sheet / Modal */}
      {editingExpense && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setEditingExpense(null)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#f6f8f7] dark:bg-[#0e1513] border border-slate-200/80 dark:border-white/[0.08] p-5 sm:p-6 shadow-2xl animate-view-in"
            onClick={(e) => e.stopPropagation()}
          >
            <ExpenseFormView
              categories={categories}
              defaultType={editingExpense.type}
              initialExpense={editingExpense}
              onSave={handleSaveExpense}
              onDelete={handleDeleteExpense}
              onQuickAddCategory={handleQuickAddCategory}
              onCancel={() => setEditingExpense(null)}
              isModal
            />
          </div>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
}
