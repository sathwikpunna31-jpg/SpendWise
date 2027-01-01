import React from 'react';
import {
  BarChart3,
  Home,
  Moon,
  Plus,
  ReceiptText,
  Settings,
  Sun,
} from 'lucide-react';
import type { NavTab, ThemeMode } from '../types';

interface NavShellProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  effectiveTheme: 'light' | 'dark';
  themeMode: ThemeMode;
  onCycleTheme: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'transactions', label: 'Transactions', icon: ReceiptText },
  { id: 'add', label: 'Add', icon: Plus },
  { id: 'summary', label: 'Summary', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function NavShell({
  activeTab,
  onSelectTab,
  effectiveTheme,
  themeMode,
  onCycleTheme,
  children,
}: NavShellProps) {
  return (
    <div className="min-h-dvh bg-[#f6f8f7] dark:bg-[#0b110f] text-[#111816] dark:text-[#eef2f0] transition-colors duration-200">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col md:fixed md:inset-y-0 md:left-0 md:w-64 bg-white dark:bg-[#111916] border-r border-slate-200/80 dark:border-white/[0.08] px-4 py-6 z-30">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="flex items-center gap-3 px-2 mb-8 text-left group cursor-pointer"
        >
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center shadow-sm shadow-emerald-500/25">
            <span className="text-white font-display font-extrabold text-xl leading-none">₹</span>
          </div>
          <div>
            <div className="font-display font-bold text-lg tracking-tight leading-tight text-[#111816] dark:text-white">
              SpendWise
            </div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Personal &amp; Family
            </div>
          </div>
        </button>

        {/* Primary Add CTA */}
        <button
          type="button"
          onClick={() => onSelectTab('add')}
          className="mb-6 w-full flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 hover:bg-emerald-600 active:scale-[0.98] text-white font-semibold text-sm py-3 px-4 shadow-sm shadow-emerald-500/25 transition cursor-pointer"
        >
          <Plus className="w-4.5 h-4.5 stroke-[2.5]" />
          Add Expense
        </button>

        {/* Navigation Links */}
        <nav className="flex flex-col gap-1 flex-1" aria-label="Main navigation">
          {NAV_ITEMS.filter((i) => i.id !== 'add').map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                  active
                    ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-white/[0.05] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className={`w-4.5 h-4.5 ${active ? 'stroke-[2.25]' : 'stroke-[1.9]'}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Subtle Footer Theme Switch */}
        <div className="pt-4 border-t border-slate-200/70 dark:border-white/[0.07]">
          <button
            type="button"
            onClick={onCycleTheme}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-white/[0.05] transition cursor-pointer"
            title="Switch theme"
          >
            <span className="flex items-center gap-2.5">
              {effectiveTheme === 'dark' ? (
                <Moon className="w-4 h-4 text-emerald-400" />
              ) : (
                <Sun className="w-4 h-4 text-amber-500" />
              )}
              {themeMode === 'system'
                ? 'System theme'
                : effectiveTheme === 'dark'
                ? 'Dark mode'
                : 'Light mode'}
            </span>
            <span className="text-[10px] uppercase tracking-wider text-slate-400">
              INR
            </span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="md:pl-64 min-h-dvh">
        <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 pt-5 md:pt-8 pb-nav-safe md:pb-12">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/92 dark:bg-[#111916]/92 backdrop-blur-xl border-t border-slate-200/80 dark:border-white/[0.08] safe-bottom px-2 pt-2"
      >
        <div className="grid grid-cols-5 items-center max-w-md mx-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;

            if (item.id === 'add') {
              return (
                <div key={item.id} className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => onSelectTab('add')}
                    aria-label="Add Expense"
                    className={`-mt-6 w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer ${
                      active
                        ? 'bg-emerald-600 text-white shadow-emerald-600/35 ring-4 ring-emerald-100 dark:ring-emerald-900/50'
                        : 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-emerald-500/30'
                    }`}
                  >
                    <Plus className="w-6.5 h-6.5 stroke-[2.5]" />
                  </button>
                </div>
              );
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition cursor-pointer ${
                  active
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.3]' : 'stroke-[1.8]'}`} />
                <span className={`text-[10px] leading-tight ${active ? 'font-semibold' : 'font-medium'}`}>
                  {item.label === 'Transactions' ? 'History' : item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
