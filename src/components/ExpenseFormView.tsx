import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Check, Plus, Trash2, User, Users, X } from 'lucide-react';
import {
  PAYMENT_METHODS,
  type Category,
  type Expense,
  type ExpenseType,
  type PaymentMethod,
} from '../types';
import { generateId, getTodayISO } from '../utils/format';

interface ExpenseFormViewProps {
  categories: Category[];
  defaultType: ExpenseType;
  initialExpense?: Expense | null;
  onSave: (expense: Expense, isEdit: boolean) => Promise<void>;
  onDelete?: (expense: Expense) => Promise<void>;
  onQuickAddCategory: (name: string, type: ExpenseType) => Promise<Category>;
  onCancel?: () => void;
  isModal?: boolean;
}

export function ExpenseFormView({
  categories,
  defaultType,
  initialExpense,
  onSave,
  onDelete,
  onQuickAddCategory,
  onCancel,
  isModal = false,
}: ExpenseFormViewProps) {
  const isEdit = Boolean(initialExpense);
  const amountRef = useRef<HTMLInputElement>(null);

  const [type, setType] = useState<ExpenseType>(initialExpense?.type ?? defaultType);
  const [amountStr, setAmountStr] = useState<string>(
    initialExpense ? String(initialExpense.amount) : ''
  );
  const [description, setDescription] = useState<string>(initialExpense?.description ?? '');
  const [date, setDate] = useState<string>(initialExpense?.date ?? getTodayISO());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | undefined>(
    initialExpense?.paymentMethod
  );
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    initialExpense?.categoryId ?? ''
  );
  const [error, setError] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false);

  // Quick inline category add
  const [addingCat, setAddingCat] = useState<boolean>(false);
  const [newCatName, setNewCatName] = useState<string>('');
  const [catError, setCatError] = useState<string>('');

  const typeCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );

  // Keep selected category valid when switching Family/Personal
  useEffect(() => {
    if (typeCategories.length === 0) {
      setSelectedCategoryId('');
      return;
    }
    const stillExists = typeCategories.some((c) => c.id === selectedCategoryId);
    if (!stillExists) {
      // Try matching initialExpense if same type
      if (initialExpense && initialExpense.type === type) {
        const match = typeCategories.find((c) => c.id === initialExpense.categoryId);
        if (match) {
          setSelectedCategoryId(match.id);
          return;
        }
      }
      setSelectedCategoryId(typeCategories[0].id);
    }
  }, [type, typeCategories, selectedCategoryId, initialExpense]);

  // Autofocus amount input and ensure today's local date is selected for new entries
  useEffect(() => {
    if (!isEdit) {
      setDate(getTodayISO());
      const timer = setTimeout(() => amountRef.current?.focus(), 80);
      return () => clearTimeout(timer);
    }
  }, [isEdit]);

  const handleTypeChange = (nextType: ExpenseType) => {
    setType(nextType);
    setAddingCat(false);
    setNewCatName('');
    setCatError('');
  };

  const handleQuickAddCat = async () => {
    setCatError('');
    try {
      const created = await onQuickAddCategory(newCatName, type);
      setSelectedCategoryId(created.id);
      setNewCatName('');
      setAddingCat(false);
    } catch (err) {
      setCatError(err instanceof Error ? err.message : 'Could not add category.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const parsedAmount = Number.parseFloat(amountStr);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Enter a valid amount greater than ₹0.');
      amountRef.current?.focus();
      return;
    }

    const chosenCat = typeCategories.find((c) => c.id === selectedCategoryId);
    const trimmedDesc = description.trim();

    if (!chosenCat && !(isEdit && initialExpense?.categoryName)) {
      setError('Please select or create a category.');
      return;
    }

    setSaving(true);
    try {
      const now = new Date().toISOString();
      const expense: Expense = {
        id: initialExpense?.id ?? generateId(),
        amount: Math.round(parsedAmount * 100) / 100,
        type,
        categoryId: chosenCat?.id ?? initialExpense?.categoryId ?? '',
        categoryName: chosenCat?.name ?? initialExpense?.categoryName ?? 'Uncategorized',
        description: trimmedDesc,
        date: date || getTodayISO(),
        paymentMethod,
        createdAt: initialExpense?.createdAt ?? now,
        updatedAt: now,
      };
      await onSave(expense, isEdit);
      if (!isEdit) {
        setAmountStr('');
        setDescription('');
        setDate(getTodayISO());
        setPaymentMethod(undefined);
        setSaving(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save expense.');
      setSaving(false);
    }
  };

  return (
    <div className={isModal ? '' : 'animate-view-in'}>
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className={`font-display font-bold tracking-tight text-[#111816] dark:text-white ${isModal ? 'text-xl' : 'text-2xl'}`}>
            {isEdit ? 'Edit Expense' : 'Add Expense'}
          </h1>
          {!isModal && (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Record it in seconds. One tap to save.
            </p>
          )}
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            className="w-9 h-9 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-white/[0.08] transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Amount Card */}
        <div className="rounded-3xl bg-white dark:bg-[#131d1a] border border-slate-200/80 dark:border-white/[0.08] p-5 sm:p-6 text-center focus-within:border-emerald-400 dark:focus-within:border-emerald-500/60 focus-within:ring-4 focus-within:ring-emerald-500/10 transition">
          <label
            htmlFor="expense-amount"
            className="block text-[11px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-2"
          >
            Amount (INR)
          </label>
          <div className="inline-flex items-center justify-center gap-1.5 max-w-full">
            <span className="font-display font-bold text-3xl sm:text-4xl text-emerald-500 select-none">
              ₹
            </span>
            <input
              ref={amountRef}
              id="expense-amount"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              placeholder="0"
              value={amountStr}
              onChange={(e) => {
                setAmountStr(e.target.value);
                if (error) setError('');
              }}
              className="w-44 sm:w-56 bg-transparent font-display font-extrabold text-4xl sm:text-5xl tabular-nums text-[#111816] dark:text-white placeholder:text-slate-300 dark:placeholder:text-slate-600 focus:outline-none text-center"
            />
          </div>
        </div>

        {/* Type Segmented Toggle */}
        <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-slate-200/60 dark:bg-white/[0.06]">
          <button
            type="button"
            onClick={() => handleTypeChange('family')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-semibold transition cursor-pointer ${
              type === 'family'
                ? 'bg-white dark:bg-[#1a2824] text-emerald-700 dark:text-emerald-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            Family
          </button>
          <button
            type="button"
            onClick={() => handleTypeChange('personal')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-semibold transition cursor-pointer ${
              type === 'personal'
                ? 'bg-white dark:bg-[#1a2824] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <User className="w-4 h-4" />
            Personal
          </button>
        </div>

        {/* Form Body Card */}
        <div className="rounded-3xl bg-white dark:bg-[#131d1a] border border-slate-200/80 dark:border-white/[0.08] p-5 space-y-5">
          {/* Category Chips */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {type === 'family' ? 'Family Category' : 'Personal Category'}
              </label>
              {!addingCat && (
                <button
                  type="button"
                  onClick={() => setAddingCat(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New
                </button>
              )}
            </div>

            {addingCat && (
              <div className="mb-3 flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newCatName}
                    onChange={(e) => {
                      setNewCatName(e.target.value);
                      setCatError('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleQuickAddCat();
                      }
                    }}
                    placeholder={`New ${type} category name`}
                    className="flex-1 rounded-xl bg-slate-50 dark:bg-white/[0.05] border border-slate-200 dark:border-white/[0.1] px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => void handleQuickAddCat()}
                    className="px-3 py-2 rounded-xl bg-emerald-500 text-white text-xs font-semibold hover:bg-emerald-600 transition cursor-pointer"
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingCat(false);
                      setNewCatName('');
                      setCatError('');
                    }}
                    className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.07] cursor-pointer"
                    aria-label="Cancel new category"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {catError && <p className="text-xs text-rose-500">{catError}</p>}
              </div>
            )}

            {typeCategories.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No {type} categories yet. Tap <strong>+ New</strong> to create one.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {typeCategories.map((cat) => {
                  const selected = selectedCategoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategoryId(cat.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-[13px] font-medium border transition cursor-pointer ${
                        selected
                          ? 'bg-emerald-500 text-white border-emerald-500 shadow-sm shadow-emerald-500/20'
                          : 'bg-slate-50 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/[0.08] hover:border-emerald-300 dark:hover:border-emerald-500/40'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: selected ? '#ffffff' : cat.color }}
                      />
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Description */}
          <div>
            <label
              htmlFor="expense-description"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2"
            >
              Reason / Description (optional)
            </label>
            <input
              id="expense-description"
              type="text"
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (error) setError('');
              }}
              placeholder={
                type === 'family'
                  ? 'e.g., Monthly groceries, Electricity bill'
                  : 'e.g., Coffee, Auto ride, Headphones'
              }
              className="w-full rounded-xl bg-slate-50 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.09] px-3.5 py-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 transition"
            />
          </div>

          {/* Optional Date + Payment Method */}
          <div className="pt-1 border-t border-slate-100 dark:border-white/[0.06] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex-1">
                <label
                  htmlFor="expense-date"
                  className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  Date (optional)
                </label>
                <input
                  id="expense-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-xl bg-slate-50 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.09] px-3 py-2.5 text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500 transition"
                />
              </div>

              <div className="flex-1">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1.5">
                  Payment (optional)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {PAYMENT_METHODS.map((pm) => {
                    const active = paymentMethod === pm;
                    return (
                      <button
                        key={pm}
                        type="button"
                        onClick={() => setPaymentMethod(active ? undefined : pm)}
                        className={`px-2.5 py-2 rounded-xl text-xs font-medium border transition cursor-pointer ${
                          active
                            ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                            : 'bg-slate-50 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-white/[0.08] hover:border-slate-300'
                        }`}
                      >
                        {pm === 'Bank Transfer' ? 'Bank' : pm}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Inline Error */}
        {error && (
          <p role="alert" className="text-sm font-medium text-rose-600 dark:text-rose-400 px-1">
            {error}
          </p>
        )}

        {/* Save Button */}
        <button
          type="submit"
          disabled={saving}
          className="w-full flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 hover:bg-emerald-600 active:scale-[0.99] disabled:opacity-60 text-white font-display font-bold text-base py-4 shadow-md shadow-emerald-500/20 transition cursor-pointer"
        >
          <Check className="w-5 h-5 stroke-[2.75]" />
          {saving ? 'Saving...' : isEdit ? 'Update Expense' : 'Save Expense'}
        </button>

        {/* Delete action in Edit Mode */}
        {isEdit && initialExpense && onDelete && (
          <div className="pt-1 flex justify-center">
            {confirmDelete ? (
              <div className="inline-flex items-center gap-2 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 px-3 py-2">
                <span className="text-xs font-medium text-rose-700 dark:text-rose-300">
                  Delete this expense?
                </span>
                <button
                  type="button"
                  onClick={() => void onDelete(initialExpense)}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer"
                >
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2 py-1 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/10 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline py-2 px-3 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Expense
              </button>
            )}
          </div>
        )}
      </form>
    </div>
  );
}
