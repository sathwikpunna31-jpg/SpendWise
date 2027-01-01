const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const inrCompactFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/**
 * Format an amount in Indian Rupees (e.g. ₹1,25,000 or ₹450.50).
 */
export function formatINR(amount: number, opts?: { compact?: boolean }): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (opts?.compact) {
    if (Math.abs(safe) >= 100000) {
      return `₹${(safe / 100000).toFixed(safe % 100000 === 0 ? 0 : 1)}L`;
    }
    if (Math.abs(safe) >= 1000) {
      return `₹${(safe / 1000).toFixed(safe % 1000 === 0 ? 0 : 1)}k`;
    }
    return inrCompactFormatter.format(safe);
  }
  return inrFormatter.format(safe);
}

/**
 * Returns local today's date as YYYY-MM-DD (avoids UTC offset bugs in IST).
 */
export function getTodayISO(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns local current month key as YYYY-MM.
 */
export function getCurrentMonthKey(date: Date = new Date()): string {
  return getTodayISO(date).slice(0, 7);
}

/**
 * Shifts a YYYY-MM month key by delta months.
 */
export function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Formats YYYY-MM as "January 2027" (or short "Jan '27").
 */
export function formatMonthLabel(monthKey: string, short = false): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const dt = new Date(y, m - 1, 1);
  if (short) {
    return dt.toLocaleDateString('en-IN', { month: 'short' });
  }
  return dt.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

/**
 * Friendly date label for transaction group headers: Today, Yesterday, or "12 Jan 2027".
 */
export function formatDateHeading(dateStr: string, todayStr: string = getTodayISO()): string {
  if (dateStr === todayStr) return 'Today';
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const yesterday = new Date(ty, tm - 1, td - 1);
  if (dateStr === getTodayISO(yesterday)) return 'Yesterday';

  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: y === ty ? undefined : 'numeric',
  });
}

/**
 * Compact date label like "12 Jan".
 */
export function formatShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getGreeting(hour: number = new Date().getHours()): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}
