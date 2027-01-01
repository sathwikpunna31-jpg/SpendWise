import type { Category, Expense, SummaryScope } from '../types';
import {
  computeCategoryBreakdown,
  computeTotals,
  filterExpensesByMonth,
  filterExpensesByScope,
  sortExpensesNewestFirst,
} from './analytics';
import { formatINR, formatMonthLabel, formatShortDate } from './format';

/**
 * Formats INR safely for standard PDF fonts (which lack the Unicode ₹ glyph).
 */
function formatRsPdf(amount: number): string {
  const num = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
  return `Rs. ${num}`;
}

function scopeLabel(scope: SummaryScope): string {
  if (scope === 'family') return 'Family Expenses';
  if (scope === 'personal') return 'Personal Expenses';
  return 'All Expenses (Family + Personal)';
}

function safeFileSlug(monthKey: string, scope: SummaryScope): string {
  const scopePart = scope === 'all' ? 'all' : scope;
  const monthPart = monthKey === 'all' ? 'all-months' : monthKey;
  return `spendwise-${scopePart}-${monthPart}`;
}

export function buildShareSummaryText(params: {
  expenses: Expense[];
  categories: Category[];
  monthKey: string;
  scope: SummaryScope;
}): string {
  const { expenses, categories, monthKey, scope } = params;
  const monthExpenses = filterExpensesByMonth(expenses, monthKey);
  const scoped = sortExpensesNewestFirst(filterExpensesByScope(monthExpenses, scope));
  const totals = computeTotals(monthExpenses);
  const breakdown = computeCategoryBreakdown(monthExpenses, categories, scope);

  const monthTitle = monthKey === 'all' ? 'All Months' : formatMonthLabel(monthKey);
  const title =
    scope === 'family'
      ? `SpendWise — Family Expense Summary`
      : scope === 'personal'
      ? `SpendWise — Personal Expense Summary`
      : `SpendWise — Monthly Expense Summary`;

  const lines: string[] = [
    `*${title}*`,
    `📅 Period: ${monthTitle}`,
    '',
  ];

  if (scope === 'all') {
    lines.push(`*Total Spent:* ${formatINR(totals.total)}`);
    lines.push(`• Family: ${formatINR(totals.family)} (${totals.familyCount})`);
    lines.push(`• Personal: ${formatINR(totals.personal)} (${totals.personalCount})`);
  } else {
    const scopeTotal = scope === 'family' ? totals.family : totals.personal;
    const scopeCount = scope === 'family' ? totals.familyCount : totals.personalCount;
    lines.push(`*Total ${scope === 'family' ? 'Family' : 'Personal'} Spent:* ${formatINR(scopeTotal)} (${scopeCount} ${scopeCount === 1 ? 'entry' : 'entries'})`);
  }

  if (breakdown.length > 0) {
    lines.push('', '*Category Breakdown:*');
    for (const item of breakdown) {
      lines.push(`• ${item.name}: ${formatINR(item.amount)} (${item.percentage}%)`);
    }
  }

  if (scoped.length > 0) {
    const preview = scoped.slice(0, 15);
    lines.push('', scope === 'all' ? '*Transactions:*' : '*Recent Entries:*');
    for (const exp of preview) {
      const tag = scope === 'all' ? ` [${exp.type === 'family' ? 'Family' : 'Personal'}]` : '';
      const label = exp.description.trim() || exp.categoryName || 'Expense';
      lines.push(`• ${formatShortDate(exp.date)} — ${label}: ${formatINR(exp.amount)}${tag}`);
    }
    if (scoped.length > 15) {
      lines.push(`...and ${scoped.length - 15} more ${scoped.length - 15 === 1 ? 'entry' : 'entries'}.`);
    }
  } else {
    lines.push('', '_No expenses recorded for this period._');
  }

  lines.push('', '_Shared via SpendWise_');
  return lines.join('\n');
}

export function buildWhatsAppUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export async function exportMonthlyPDF(params: {
  expenses: Expense[];
  categories: Category[];
  monthKey: string;
  scope: SummaryScope;
}): Promise<string> {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const { expenses, categories, monthKey, scope } = params;
  const monthExpenses = filterExpensesByMonth(expenses, monthKey);
  const scoped = sortExpensesNewestFirst(filterExpensesByScope(monthExpenses, scope));
  const totals = computeTotals(monthExpenses);
  const breakdown = computeCategoryBreakdown(monthExpenses, categories, scope);
  const monthTitle = monthKey === 'all' ? 'All Months' : formatMonthLabel(monthKey);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header band
  doc.setFillColor(16, 185, 129);
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('SpendWise', 14, 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`${scopeLabel(scope)}  |  ${monthTitle}`, 14, 21);

  doc.setTextColor(17, 24, 22);
  let y = 38;

  // Summary boxes
  const displayTotal =
    scope === 'family' ? totals.family : scope === 'personal' ? totals.personal : totals.total;
  doc.setFillColor(246, 248, 247);
  doc.roundedRect(14, y, pageWidth - 28, 20, 3, 3, 'F');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('TOTAL SPENDING', 20, y + 7);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(17, 24, 22);
  doc.text(formatRsPdf(displayTotal), 20, y + 15);

  if (scope === 'all') {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text('FAMILY', 92, y + 7);
    doc.text('PERSONAL', 142, y + 7);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(5, 150, 105);
    doc.text(formatRsPdf(totals.family), 92, y + 15);
    doc.setTextColor(51, 65, 85);
    doc.text(formatRsPdf(totals.personal), 142, y + 15);
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text('TRANSACTIONS', 142, y + 7);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(17, 24, 22);
    doc.text(String(scoped.length), 142, y + 15);
  }

  y += 28;

  // Category breakdown table
  if (breakdown.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(17, 24, 22);
    doc.text('Category Breakdown', 14, y);
    y += 4;

    autoTable(doc, {
      startY: y,
      head: [['Category', ...(scope === 'all' ? ['Type'] : []), 'Entries', 'Share', 'Amount']],
      body: breakdown.map((b) => [
        b.name,
        ...(scope === 'all' ? [b.type === 'family' ? 'Family' : 'Personal'] : []),
        String(b.count),
        `${b.percentage}%`,
        formatRsPdf(b.amount),
      ]),
      theme: 'striped',
      headStyles: { fillColor: [16, 185, 129], textColor: 255, fontSize: 9 },
      styles: { fontSize: 9, cellPadding: 3 },
      columnStyles: {
        [scope === 'all' ? 4 : 3]: { halign: 'right', fontStyle: 'bold' },
      },
      margin: { left: 14, right: 14 },
    });

    const lastY = (doc as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 20;
    y = lastY + 10;
  }

  // Transactions table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(17, 24, 22);
  doc.text('Transactions', 14, y);
  y += 4;

  autoTable(doc, {
    startY: y,
    head: [['Date', 'Description', 'Category', 'Type', 'Payment', 'Amount']],
    body:
      scoped.length > 0
        ? scoped.map((e) => [
            e.date,
            e.description.trim() || e.categoryName || 'Expense',
            e.categoryName,
            e.type === 'family' ? 'Family' : 'Personal',
            e.paymentMethod ?? '-',
            formatRsPdf(e.amount),
          ])
        : [['-', 'No expenses recorded for this period.', '-', '-', '-', '-']],
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    columnStyles: {
      5: { halign: 'right', fontStyle: 'bold' },
    },
    margin: { left: 14, right: 14 },
  });

  const fileName = `${safeFileSlug(monthKey, scope)}.pdf`;
  doc.save(fileName);
  return fileName;
}

export async function exportMonthlyExcel(params: {
  expenses: Expense[];
  categories: Category[];
  monthKey: string;
  scope: SummaryScope;
}): Promise<string> {
  const XLSX = await import('xlsx');
  const { expenses, categories, monthKey, scope } = params;
  const monthExpenses = filterExpensesByMonth(expenses, monthKey);
  const scoped = sortExpensesNewestFirst(filterExpensesByScope(monthExpenses, scope));
  const totals = computeTotals(monthExpenses);
  const breakdown = computeCategoryBreakdown(monthExpenses, categories, scope);
  const monthTitle = monthKey === 'all' ? 'All Months' : formatMonthLabel(monthKey);

  const wb = XLSX.utils.book_new();

  // Sheet 1: Summary
  const summaryRows: Array<Array<string | number>> = [
    ['SpendWise Expense Report', ''],
    ['Period', monthTitle],
    ['Scope', scopeLabel(scope)],
    ['Currency', 'INR'],
    ['', ''],
  ];

  if (scope === 'all') {
    summaryRows.push(['Total Spending (INR)', totals.total]);
    summaryRows.push(['Family Spending (INR)', totals.family]);
    summaryRows.push(['Personal Spending (INR)', totals.personal]);
    summaryRows.push(['Total Transactions', totals.count]);
  } else {
    summaryRows.push([
      `${scope === 'family' ? 'Family' : 'Personal'} Spending (INR)`,
      scope === 'family' ? totals.family : totals.personal,
    ]);
    summaryRows.push(['Transactions', scoped.length]);
  }

  const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);
  summarySheet['!cols'] = [{ wch: 28 }, { wch: 24 }];
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Summary');

  // Sheet 2: Category Breakdown
  const catRows: Array<Array<string | number>> = [
    ['Category', 'Type', 'Entries', 'Share (%)', 'Amount (INR)'],
    ...breakdown.map((b) => [
      b.name,
      b.type === 'family' ? 'Family' : 'Personal',
      b.count,
      b.percentage,
      b.amount,
    ]),
  ];
  const catSheet = XLSX.utils.aoa_to_sheet(catRows);
  catSheet['!cols'] = [{ wch: 22 }, { wch: 12 }, { wch: 10 }, { wch: 12 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, catSheet, 'Categories');

  // Sheet 3: Transactions
  const txRows: Array<Array<string | number>> = [
    ['Date', 'Description', 'Category', 'Type', 'Payment Method', 'Amount (INR)'],
    ...scoped.map((e) => [
      e.date,
      e.description.trim() || e.categoryName || 'Expense',
      e.categoryName,
      e.type === 'family' ? 'Family' : 'Personal',
      e.paymentMethod ?? '',
      e.amount,
    ]),
  ];
  const txSheet = XLSX.utils.aoa_to_sheet(txRows);
  txSheet['!cols'] = [
    { wch: 13 },
    { wch: 30 },
    { wch: 18 },
    { wch: 12 },
    { wch: 16 },
    { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, txSheet, 'Transactions');

  const fileName = `${safeFileSlug(monthKey, scope)}.xlsx`;
  XLSX.writeFile(wb, fileName);
  return fileName;
}
