import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTransaction } from '../../test/fixtures/transaction';
import { formatCurrency, formatDate } from '../BalanceOverview/balanceUtils';
import { TransactionsList } from './TransactionsList';

describe('TransactionsList', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders date sections and closing balances from newest to oldest', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-05T12:00:00'));

    const transactions = [
      createTransaction({
        id: 'newest',
        reference: 'Newest payout',
        type: 'PAYOUT',
        status: 'PAID',
        netAmount: 20,
        fulfilmentDate: '2026-12-04',
        dailyClosingBalance: -10,
      }),
      createTransaction({
        id: 'oldest',
        reference: 'Oldest order',
        netAmount: 10,
        fulfilmentDate: '2026-12-03',
        dailyClosingBalance: 10,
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

  it('renders the API-provided closing balance instead of recalculating visible transactions', () => {
    const transaction = createTransaction({
      netAmount: 10,
      dailyClosingBalance: 123.45,
    });

    render(
      <TransactionsList
        transactions={[transaction]}
        onTransactionClick={vi.fn()}
      />,
    );

    expect(screen.getByText(formatCurrency(123.45))).toBeInTheDocument();
  });

  it('renders transactions without fulfilment dates in a separate undated section', () => {
    const transaction = createTransaction({
      reference: 'Undated transaction',
      fulfilmentDate: null,
      dailyClosingBalance: null,
    });

    render(
      <TransactionsList
        transactions={[transaction]}
        onTransactionClick={vi.fn()}
      />,
    );

    const undatedSection = screen.getByRole('region', {
      name: 'Undated transactions',
    });
    expect(
      within(undatedSection).getByText('Undated transaction'),
    ).toBeInTheDocument();
  });
});
