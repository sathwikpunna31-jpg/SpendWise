import React, { useRef, useState } from 'react';
import {
  Cloud,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  Monitor,
  Moon,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import type { BackupPayload, Category, Expense, ExpenseType, ThemeMode } from '../types';
import { downloadJsonFile, validateBackupPayload } from '../utils/backup';
import { buildBackupPayload } from '../db/storage';
import { getApiSecret, getCloudApiUrl, isCloudConfigured, setApiSecret } from '../db/cloudSync';
import { exportMonthlyExcel, exportMonthlyPDF } from '../utils/export';
import { getTodayISO } from '../utils/format';
import { CategoryManager } from './CategoryManager';

interface SettingsViewProps {
  expenses: Expense[];
  categories: Category[];
  monthKey: string;
  themeMode: ThemeMode;
  isPersisted: boolean;
  cloudStatus: 'local' | 'syncing' | 'synced' | 'error';
  onSyncCloud: () => Promise<void>;
  canInstallPwa: boolean;
  onInstallPwa: () => Promise<void>;
  onChangeTheme: (theme: ThemeMode) => Promise<void>;
  onAddCategory: (name: string, type: ExpenseType, color?: string) => Promise<void>;
  onRenameCategory: (id: string, newName: string) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
  onRestoreBackup: (payload: BackupPayload, mode: 'replace' | 'merge') => Promise<void>;
  onClearAllData: (resetCategories: boolean) => Promise<void>;
  onNotify: (message: string, tone?: 'success' | 'info' | 'error') => void;
}

export function SettingsView({
  expenses,
  categories,
  monthKey,
  themeMode,
  isPersisted,
  cloudStatus,
  onSyncCloud,
  canInstallPwa,
  onInstallPwa,
  onChangeTheme,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
  onRestoreBackup,
  onClearAllData,
  onNotify,
}: SettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingBackup, setPendingBackup] = useState<BackupPayload | null>(null);
  const [confirmClearStep, setConfirmClearStep] = useState<0 | 1>(0);
  const [apiKeyInput, setApiKeyInput] = useState<string>(() => getApiSecret());
  const cloudConfigured = isCloudConfigured();

  const handleBackupDownload = async () => {
    try {
      const payload = await buildBackupPayload();
      const file = `spendwise-backup-${getTodayISO()}.json`;
      downloadJsonFile(payload, file);
      onNotify(`Backup saved as ${file}`);
    } catch {
      onNotify('Failed to create backup', 'error');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const raw: unknown = JSON.parse(text);
      const validated = validateBackupPayload(raw);
      setPendingBackup(validated);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Invalid backup file.',
        'error'
      );
    }
  };

  const handleConfirmRestore = async (mode: 'replace' | 'merge') => {
    if (!pendingBackup) return;
    try {
      await onRestoreBackup(pendingBackup, mode);
      setPendingBackup(null);
      onNotify(`Backup restored (${mode === 'replace' ? 'replaced' : 'merged'})`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Restore failed', 'error');
    }
  };

  const handleExportPdf = async () => {
    try {
      const file = await exportMonthlyPDF({ expenses, categories, monthKey, scope: 'all' });
      onNotify(`Saved ${file}`);
    } catch {
      onNotify('PDF export failed', 'error');
    }
  };

  const handleExportExcel = async () => {
    try {
      const file = await exportMonthlyExcel({ expenses, categories, monthKey, scope: 'all' });
      onNotify(`Saved ${file}`);
    } catch {
      onNotify('Excel export failed', 'error');
    }
  };

  return (
    <div className="space-y-5 animate-view-in">
      <header>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#111816] dark:text-white">
          Settings
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Simple preferences, categories, and backups.
        </p>
      </header>

      {/* Currency & Theme */}
      <section className="rounded-3xl bg-white dark:bg-[#131d1a] border border-slate-200/80 dark:border-white/[0.08] p-5 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display font-semibold text-sm text-[#111816] dark:text-white">
              Currency
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Formatted in Indian numbering (₹1,25,000)
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
            ₹ INR
          </span>
        </div>

        <div className="border-t border-slate-100 dark:border-white/[0.06] pt-4">
          <h2 className="font-display font-semibold text-sm text-[#111816] dark:text-white mb-2.5">
            Appearance
          </h2>
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-white/[0.06]">
            {([
              { id: 'light', label: 'Light', icon: Sun },
              { id: 'dark', label: 'Dark', icon: Moon },
              { id: 'system', label: 'System', icon: Monitor },
            ] as Array<{ id: ThemeMode; label: string; icon: React.ComponentType<{ className?: string }> }>).map(
              (opt) => {
                const Icon = opt.icon;
                const active = themeMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => void onChangeTheme(opt.id)}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#1b2924] text-emerald-700 dark:text-emerald-300 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {opt.label}
                  </button>
                );
              }
            )}
          </div>
        </div>
      </section>

      {/* Install App (PWA) */}
      {canInstallPwa && (
        <section className="rounded-3xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-semibold text-sm text-emerald-950 dark:text-emerald-100">
                Install SpendWise
              </h2>
              <p className="text-xs text-emerald-800/80 dark:text-emerald-200/80">
                Add to your home screen for quick offline access.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void onInstallPwa()}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
          >
            Install
          </button>
        </section>
      )}

      {/* Cloud Sync (shown when VITE_API_URL is configured) */}
      {cloudConfigured && (
        <section className="rounded-3xl bg-white dark:bg-[#131d1a] border border-slate-200/80 dark:border-white/[0.08] p-5 space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Cloud className="w-4.5 h-4.5" />
              </div>
              <div>
                <h2 className="font-display font-semibold text-sm text-[#111816] dark:text-white">
                  Cloud Sync
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[200px] sm:max-w-xs">
                  {getCloudApiUrl()}
                </p>
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${
                cloudStatus === 'synced'
                  ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : cloudStatus === 'syncing'
                  ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
              }`}
            >
              {cloudStatus === 'synced' ? 'Synced' : cloudStatus === 'syncing' ? 'Syncing...' : 'Offline / Error'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="API secret key (if set on Render)"
              className="flex-1 rounded-xl bg-slate-50 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.09] px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="button"
              onClick={() => {
                setApiSecret(apiKeyInput);
                void onSyncCloud();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${cloudStatus === 'syncing' ? 'animate-spin' : ''}`} />
              Sync Now
            </button>
          </div>
        </section>
      )}

      {/* Category Management */}
      <section className="rounded-3xl bg-white dark:bg-[#131d1a] border border-slate-200/80 dark:border-white/[0.08] p-5 space-y-4">
        <div>
          <h2 className="font-display font-semibold text-base text-[#111816] dark:text-white">
            Manage Categories
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Family and Personal categories stay completely separate.
          </p>
        </div>

        <CategoryManager
          categories={categories}
          expenses={expenses}
          onAddCategory={onAddCategory}
          onRenameCategory={onRenameCategory}
          onDeleteCategory={onDeleteCategory}
        />
      </section>

      {/* Data Export & Backup */}
      <section className="rounded-3xl bg-white dark:bg-[#131d1a] border border-slate-200/80 dark:border-white/[0.08] p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display font-semibold text-base text-[#111816] dark:text-white">
              Data Export &amp; Backup
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              All data is stored privately on this device using IndexedDB.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${
              isPersisted
                ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-slate-100 dark:bg-white/[0.06] text-slate-500 dark:text-slate-400'
            }`}
          >
            {isPersisted ? <ShieldCheck className="w-3.5 h-3.5" /> : <Database className="w-3.5 h-3.5" />}
            {isPersisted ? 'Protected' : 'Local DB'}
          </span>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03]">
          <span>
            <strong className="text-slate-800 dark:text-slate-200 tabular-nums">{expenses.length}</strong>{' '}
            {expenses.length === 1 ? 'expense' : 'expenses'}
          </span>
          <span className="text-slate-300 dark:text-slate-600">•</span>
          <span>
            <strong className="text-slate-800 dark:text-slate-200 tabular-nums">{categories.length}</strong>{' '}
            categories
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => void handleBackupDownload()}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold transition cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Backup Data (JSON)
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl bg-slate-100 dark:bg-white/[0.07] hover:bg-slate-200/80 dark:hover:bg-white/[0.12] text-slate-800 dark:text-slate-100 text-sm font-semibold transition cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Restore Backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => void handleExportPdf()}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl border border-slate-200/80 dark:border-white/[0.08] hover:bg-slate-50 dark:hover:bg-white/[0.04] text-slate-700 dark:text-slate-200 text-sm font-medium transition cursor-pointer"
          >
            <FileText className="w-4 h-4 text-rose-500" />
            Monthly PDF Report
          </button>

          <button
            type="button"
            onClick={() => void handleExportExcel()}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-2xl border border-slate-200/80 dark:border-white/[0.08] hover:bg-slate-50 dark:hover:bg-white/[0.04] text-slate-700 dark:text-slate-200 text-sm font-medium transition cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            Monthly Excel Report
          </button>
        </div>

        {/* Pending Restore Confirmation */}
        {pendingBackup && (
          <div className="rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 p-4 space-y-3">
            <div className="text-xs text-amber-900 dark:text-amber-200">
              <strong className="block text-sm mb-0.5">Ready to restore backup</strong>
              Contains <strong>{pendingBackup.expenses.length}</strong> expenses and{' '}
              <strong>{pendingBackup.categories.length}</strong> categories.
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleConfirmRestore('replace')}
                className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
              >
                Replace Current Data
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmRestore('merge')}
                className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#1a2824] border border-amber-300 dark:border-amber-500/40 text-amber-900 dark:text-amber-100 text-xs font-semibold cursor-pointer"
              >
                Merge with Current
              </button>
              <button
                type="button"
                onClick={() => setPendingBackup(null)}
                className="px-3 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-white/60 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Clear Data */}
        <div className="pt-3 border-t border-slate-100 dark:border-white/[0.06]">
          {confirmClearStep === 0 ? (
            <button
              type="button"
              onClick={() => setConfirmClearStep(1)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear all expenses
            </button>
          ) : (
            <div className="rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <span className="text-xs font-medium text-rose-800 dark:text-rose-200">
                Permanently delete all saved expenses?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await onClearAllData(false);
                    setConfirmClearStep(0);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Delete Expenses
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onClearAllData(true);
                    setConfirmClearStep(0);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#1a2824] border border-rose-300 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold cursor-pointer"
                >
                  Reset All
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearStep(0)}
                  className="px-2 py-1.5 text-xs text-slate-500 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      <footer className="text-center text-xs text-slate-400 dark:text-slate-500 pb-2">
        SpendWise • Private, offline-first personal &amp; family expense tracker
      </footer>
    </div>
  );
}
