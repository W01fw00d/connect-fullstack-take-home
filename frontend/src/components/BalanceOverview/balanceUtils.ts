import type {
  TransactionEntry,
  TransactionFilter,
} from '../../types/transaction';

export type BalanceFilterItem = {
  label: string;
  value: TransactionFilter;
};

export function getBalanceFilterItems(): BalanceFilterItem[] {
  return [
    { label: 'All', value: 'all' },
    { label: 'Sales', value: 'sales' },
    { label: 'Balance Payments', value: 'balance_payments' },
    { label: 'Payouts', value: 'payouts' },
    { label: 'Other', value: 'other' },
  ];
}

export function groupTransactionsByDate(
  transactions: TransactionEntry[],
): Map<string, TransactionEntry[]> {
  const groups = new Map<string, TransactionEntry[]>();

  for (const tx of transactions) {
    const date = tx.fulfilmentDate;
    if (date === null) continue;

    const existing = groups.get(date);
    if (existing) {
      existing.push(tx);
    } else {
      groups.set(date, [tx]);
    }
  }

  return groups;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency: 'EUR',
  }).format(amount);
}

export function formatDate(dateString: string): string {
  const date = new Date(dateString + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  if (date.getTime() === today.getTime()) return 'Today';
  if (date.getTime() === yesterday.getTime()) return 'Yesterday';

  return date.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
