import React, { useMemo, useState } from 'react';
import { Check, Pencil, Plus, Trash2, User, Users, X } from 'lucide-react';
import type { Category, Expense, ExpenseType } from '../types';
import { CATEGORY_COLORS } from '../db/storage';

interface CategoryManagerProps {
  categories: Category[];
  expenses: Expense[];
  onAddCategory: (name: string, type: ExpenseType, color?: string) => Promise<void>;
  onRenameCategory: (id: string, newName: string) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
}

export function CategoryManager({
  categories,
  expenses,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
}: CategoryManagerProps) {
  const [activeType, setActiveType] = useState<ExpenseType>('family');
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState<string>(CATEGORY_COLORS[0]);
  const [error, setError] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const typeCategories = useMemo(
    () => categories.filter((c) => c.type === activeType),
    [categories, activeType]
  );

  const usageCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of expenses) {
      map.set(e.categoryId, (map.get(e.categoryId) ?? 0) + 1);
    }
    return map;
  }, [expenses]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await onAddCategory(newName, activeType, newColor);
      setNewName('');
      const nextColorIdx = (CATEGORY_COLORS.indexOf(newColor) + 1) % CATEGORY_COLORS.length;
      setNewColor(CATEGORY_COLORS[nextColorIdx]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add category.');
    }
  };

  const handleStartEdit = (cat: Category) => {
    setEditingId(cat.id);
    setEditName(cat.name);
    setConfirmDeleteId(null);
    setError('');
  };

  const handleSaveEdit = async (id: string) => {
    setError('');
    try {
      await onRenameCategory(id, editName);
      setEditingId(null);
      setEditName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to rename category.');
    }
  };

  const handleConfirmDelete = async (id: string) => {
    setError('');
    try {
      await onDeleteCategory(id);
      setConfirmDeleteId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete category.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Separate Family & Personal tabs */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-white/[0.06]">
        <button
          type="button"
          onClick={() => {
            setActiveType('family');
            setEditingId(null);
            setConfirmDeleteId(null);
            setError('');
          }}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
            activeType === 'family'
              ? 'bg-white dark:bg-[#1a2824] text-emerald-700 dark:text-emerald-300 shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          Family ({categories.filter((c) => c.type === 'family').length})
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveType('personal');
            setEditingId(null);
            setConfirmDeleteId(null);
            setError('');
          }}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
            activeType === 'personal'
              ? 'bg-white dark:bg-[#1a2824] text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <User className="w-3.5 h-3.5" />
          Personal ({categories.filter((c) => c.type === 'personal').length})
        </button>
      </div>

      {/* Add Category Form */}
      <form onSubmit={(e) => void handleAdd(e)} className="space-y-2.5">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => {
              setNewName(e.target.value);
              if (error) setError('');
            }}
            placeholder={`Add ${activeType} category...`}
            className="flex-1 rounded-xl bg-slate-50 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.09] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 transition"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold transition cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap px-0.5">
          {CATEGORY_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              onClick={() => setNewColor(color)}
              aria-label={`Select color ${color}`}
              className={`w-5 h-5 rounded-full transition cursor-pointer ${
                newColor === color ? 'ring-2 ring-offset-2 ring-slate-400 dark:ring-offset-[#131d1a] scale-110' : 'opacity-70 hover:opacity-100'
              }`}
              style={{ backgroundColor: color }}
            />
          ))}
        </div>
      </form>

      {error && (
        <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}

      {/* List */}
      <div className="divide-y divide-slate-100 dark:divide-white/[0.05] rounded-2xl border border-slate-100 dark:border-white/[0.06] overflow-hidden">
        {typeCategories.length === 0 ? (
          <div className="p-5 text-center text-xs text-slate-500 dark:text-slate-400">
            No {activeType} categories yet. Add one above.
          </div>
        ) : (
          typeCategories.map((cat) => {
            const count = usageCounts.get(cat.id) ?? 0;
            const isEditing = editingId === cat.id;
            const isConfirmingDelete = confirmDeleteId === cat.id;

            return (
              <div
                key={cat.id}
                className="flex items-center gap-3 px-3.5 py-2.5 bg-white/50 dark:bg-transparent"
              >
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: cat.color }}
                />

                {isEditing ? (
                  <div className="flex items-center gap-1.5 flex-1">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void handleSaveEdit(cat.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      autoFocus
                      className="flex-1 rounded-lg bg-slate-50 dark:bg-white/[0.07] border border-emerald-400 px-2.5 py-1 text-sm text-slate-900 dark:text-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSaveEdit(cat.id)}
                      aria-label="Save name"
                      className="p-1.5 rounded-lg bg-emerald-500 text-white hover:bg-emerald-600 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      aria-label="Cancel rename"
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.07] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex-1 min-w-0">
                      <span className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate block">
                        {cat.name}
                      </span>
                      {isConfirmingDelete && count > 0 && (
                        <span className="text-[11px] text-amber-600 dark:text-amber-400">
                          Used in {count} {count === 1 ? 'expense' : 'expenses'} (labels kept)
                        </span>
                      )}
                    </div>

                    {count > 0 && !isConfirmingDelete && (
                      <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                        {count}
                      </span>
                    )}

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleConfirmDelete(cat.id)}
                          className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold hover:bg-rose-700 cursor-pointer"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 rounded-lg text-[11px] font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-white/[0.08] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(cat)}
                          aria-label={`Rename ${cat.name}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 transition cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(cat.id);
                            setEditingId(null);
                          }}
                          aria-label={`Delete ${cat.name}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
