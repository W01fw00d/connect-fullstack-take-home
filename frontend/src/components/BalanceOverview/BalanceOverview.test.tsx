import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTransaction } from '../../test/fixtures/transaction';
import { useTransactions } from '../../hooks/useTransactions';
import { BalanceOverview } from './BalanceOverview';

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
      isError: false,
    } as unknown as ReturnType<typeof useTransactions>);

    render(<BalanceOverview supplierId={1001} />);

    expect(screen.getByText('Loading transactions...')).toBeInTheDocument();
  });

  it('shows an error state when transactions cannot be loaded', () => {
    mockUseTransactions.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
    } as unknown as ReturnType<typeof useTransactions>);

    render(<BalanceOverview supplierId={1001} />);

    expect(
      screen.getByText('Unable to load transactions.'),
    ).toBeInTheDocument();
  });

  it('shows an empty state when the response has no transactions', () => {
    mockUseTransactions.mockReturnValue({
      data: { transactions: [] },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useTransactions>);

    render(<BalanceOverview supplierId={1001} />);

    expect(screen.getByText('No transactions found.')).toBeInTheDocument();
  });

  it('renders loaded transactions and opens and closes details', () => {
    const transaction = createTransaction({
      reference: 'Loaded appointment',
      type: 'ORDER',
      status: 'COMPLETED',
    });
    mockUseTransactions.mockReturnValue({
      data: { transactions: [transaction] },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useTransactions>);

    render(<BalanceOverview supplierId={1001} />);

    fireEvent.click(screen.getByText('Loaded appointment'));
    expect(screen.getByText('Transaction Details')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByText('Transaction Details')).not.toBeInTheDocument();
  });

  it('changes the active filter through the filter tabs', () => {
    mockUseTransactions.mockReturnValue({
      data: { transactions: [] },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useTransactions>);

    render(<BalanceOverview supplierId={1001} />);
    fireEvent.click(screen.getByRole('button', { name: 'Payouts' }));

    expect(mockUseTransactions).toHaveBeenLastCalledWith(1001, 'payouts');
  });
});
