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

  it('uses the API closing balance when a date group is split across pages', () => {
    const firstPageTransaction = createTransaction({
      id: 'page-one',
      reference: 'First transaction for the date',
      fulfilmentDate: '2026-12-03',
      netAmount: 125,
      dailyClosingBalance: 987.65,
    });
    const secondPageTransaction = createTransaction({
      id: 'page-two',
      reference: 'Second transaction for the date',
      fulfilmentDate: '2026-12-03',
      netAmount: 875,
      dailyClosingBalance: 987.65,
    });

    const { rerender } = render(
      <TransactionsList
        transactions={[firstPageTransaction]}
        onTransactionClick={vi.fn()}
      />,
    );

    expect(screen.getByText(formatDate('2026-12-03'))).toBeInTheDocument();
    expect(screen.getByText(formatCurrency(987.65))).toBeInTheDocument();
    expect(
      screen.getByText('First transaction for the date'),
    ).toBeInTheDocument();

    rerender(
      <TransactionsList
        transactions={[secondPageTransaction]}
        onTransactionClick={vi.fn()}
      />,
    );

    expect(screen.getByText(formatDate('2026-12-03'))).toBeInTheDocument();
    expect(screen.getByText(formatCurrency(987.65))).toBeInTheDocument();
    expect(
      screen.getByText('Second transaction for the date'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('First transaction for the date'),
    ).not.toBeInTheDocument();
  });
});
