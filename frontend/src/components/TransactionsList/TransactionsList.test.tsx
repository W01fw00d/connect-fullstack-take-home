import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TransactionEntry } from '../../types/transaction';
import { formatCurrency, formatDate } from '../BalanceOverview/balanceUtils';
import { TransactionsList } from './TransactionsList';

function transaction(overrides: Partial<TransactionEntry>): TransactionEntry {
  return {
    id: 'tx-1',
    type: 'ORDER',
    referenceId: 'ref-1',
    reference: 'REF-1',
    description: 'Test transaction',
    amount: 10,
    netAmount: 10,
    feeAmount: 0,
    status: 'COMPLETED',
    fulfilmentDate: '2026-12-03',
    ...overrides,
  };
}

describe('TransactionsList', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders date sections and closing balances from newest to oldest', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-05T12:00:00'));

    const transactions = [
      transaction({
        id: 'newest',
        reference: 'Newest payout',
        type: 'PAYOUT',
        status: 'PAID',
        netAmount: 20,
        fulfilmentDate: '2026-12-04',
      }),
      transaction({
        id: 'oldest',
        reference: 'Oldest order',
        netAmount: 10,
        fulfilmentDate: '2026-12-03',
      }),
    ];

    render(
      <TransactionsList
        transactions={transactions}
        onTransactionClick={vi.fn()}
      />,
    );

    expect(screen.getByText('Newest payout')).toBeInTheDocument();
    expect(screen.getByText('Oldest order')).toBeInTheDocument();
    const newestDate = screen.getByText(formatDate('2026-12-04'));
    const oldestDate = screen.getByText(formatDate('2026-12-03'));
    const newestHeader = newestDate.parentElement;
    const oldestHeader = oldestDate.parentElement;

    expect(newestHeader).not.toBeNull();
    expect(oldestHeader).not.toBeNull();
    expect(
      within(newestHeader!).getByText(formatCurrency(-10)),
    ).toBeInTheDocument();
    expect(
      within(oldestHeader!).getByText(formatCurrency(10)),
    ).toBeInTheDocument();
  });
});
