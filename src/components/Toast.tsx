import { CheckCircle2, Info, RotateCcw, X } from 'lucide-react';

export interface ToastState {
  id: number;
  message: string;
  tone?: 'success' | 'info' | 'error';
  undoAction?: () => void;
}

interface ToastProps {
  toast: ToastState | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  const isError = toast.tone === 'error';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-sm"
    >
      <div
        className={`flex items-center gap-3 px-4 py-3 rounded-2xl shadow-xl border backdrop-blur-md transition ${
          isError
            ? 'bg-rose-600 text-white border-rose-500'
            : 'bg-[#111816]/95 dark:bg-white/95 text-white dark:text-[#111816] border-white/10 dark:border-slate-200'
        }`}
      >
        {isError ? (
          <Info className="w-4 h-4 shrink-0" />
        ) : (
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 dark:text-emerald-600" />
        )}
        <span className="text-sm font-medium flex-1 leading-snug">{toast.message}</span>
        {toast.undoAction && (
          <button
            type="button"
            onClick={() => {
              toast.undoAction?.();
              onDismiss();
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300 dark:text-emerald-700 hover:underline px-1.5 py-0.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Undo
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="opacity-70 hover:opacity-100 p-0.5 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
