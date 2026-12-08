import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTransaction } from '../../test/fixtures/transaction';
import { useTransactions } from '../../hooks/useTransactions';
import { BalanceOverview } from './BalanceOverview';
import { makeQueryResult } from './BalanceOverview.test-utils';

vi.mock('../../hooks/useTransactions', () => ({
  useTransactions: vi.fn(),
}));

const mockUseTransactions = vi.mocked(useTransactions);

describe('BalanceOverview', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('shows the loading state while transactions are loading', () => {
    mockUseTransactions.mockReturnValue({
      data: undefined,
      isLoading: true,
      isFetching: true,
      isError: false,
    } as unknown as ReturnType<typeof useTransactions>);

    render(<BalanceOverview supplierId={1001} />);

    expect(screen.getByText('Loading transactions...')).toBeInTheDocument();
  });

  it('renders no transaction cards when the response has no transactions', () => {
    mockUseTransactions.mockReturnValue({
      data: { transactions: [] },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useTransactions>);

    render(<BalanceOverview supplierId={1001} />);

    expect(screen.getByText('No transactions found.')).toBeInTheDocument();
    expect(screen.queryByText('Appointment')).not.toBeInTheDocument();
    expect(screen.queryByText('Payout')).not.toBeInTheDocument();
  });

  it('exposes page, date-group, and filter semantics for screen-reader navigation', () => {
    const transactions = [
      createTransaction({
        id: 'tx-first-date',
        fulfilmentDate: '2026-12-03',
      }),
      createTransaction({
        id: 'tx-second-date',
        fulfilmentDate: '2026-12-02',
      }),
    ];
    mockUseTransactions.mockReturnValue(makeQueryResult(transactions));

    render(<BalanceOverview supplierId={1001} />);

    const main = screen.getByRole('main');
    expect(
      within(main).getByRole('heading', {
        name: 'Balance Overview',
        level: 1,
      }),
    ).toBeInTheDocument();

    const dateGroups = within(main).getAllByRole('region');
    expect(dateGroups).toHaveLength(2);
    dateGroups.forEach((dateGroup) => {
      expect(
        within(dateGroup).getByRole('heading', { level: 2 }),
      ).toBeInTheDocument();
    });

    const filters = within(main).getByRole('group', {
      name: 'Transaction filters',
    });
    expect(within(filters).getAllByRole('button')).toHaveLength(5);
    expect(
      within(filters).getByRole('button', { name: 'All' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      within(filters).getByRole('button', { name: 'Sales' }),
    ).toHaveAttribute('aria-pressed', 'false');
  });

  it('changes the active filter through the filter tabs', () => {
    mockUseTransactions.mockReturnValue({
      data: { transactions: [] },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useTransactions>);

    render(<BalanceOverview supplierId={1001} />);
    fireEvent.click(screen.getByText('Payouts'));

    expect(mockUseTransactions).toHaveBeenLastCalledWith(1001, 'payouts', 0);
  });

  it('shows a clear error state when a transaction request fails', () => {
    mockUseTransactions.mockReturnValue(makeQueryResult([], { isError: true }));

    render(<BalanceOverview supplierId={1001} />);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Unable to load transactions. Please try again.',
    );
  });
});
