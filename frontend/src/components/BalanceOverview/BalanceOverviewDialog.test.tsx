import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTransaction } from '../../test/fixtures/transaction';
import { useTransactions } from '../../hooks/useTransactions';
import { BalanceOverview } from './BalanceOverview';
import { makeQueryResult } from './BalanceOverview.test-utils';

vi.mock('../../hooks/useTransactions', () => ({
  useTransactions: vi.fn(),
}));

const mockUseTransactions = vi.mocked(useTransactions);

describe('BalanceOverview dialog', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('opens a native details dialog and lets additional dialog controls receive focus', async () => {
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

    const user = userEvent.setup();
    const transactionButton = screen.getByRole('button', {
      name: /Loaded appointment/,
    });

    await user.click(transactionButton);

    const dialog = screen.getByRole('dialog', { name: 'Transaction Details' });
    const closeButton = within(dialog).getByRole('button', {
      name: 'Close transaction details',
    });

    expect(dialog).toBeInstanceOf(HTMLDialogElement);
    expect(dialog).toHaveAttribute('open');
    expect(closeButton).toHaveFocus();

    const additionalButton = document.createElement('button');
    additionalButton.textContent = 'Additional dialog action';
    dialog.append(additionalButton);

    await user.tab();
    expect(additionalButton).toHaveFocus();
  });

  it('restores focus to the transaction card even when clicking it did not focus it', async () => {
    const transaction = createTransaction({
      reference: 'Closable appointment',
    });
    mockUseTransactions.mockReturnValue({
      data: { transactions: [transaction] },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useTransactions>);

    render(<BalanceOverview supplierId={1001} />);

    const user = userEvent.setup();
    const transactionButton = screen.getByRole('button', {
      name: /Closable appointment/,
    });
    const filterButton = screen.getByRole('button', { name: 'All' });
    filterButton.focus();
    fireEvent.click(
      within(transactionButton).getByText('Closable appointment'),
    );

    const dialog = screen.getByRole('dialog', { name: 'Transaction Details' });
    await user.click(
      within(dialog).getByRole('button', {
        name: 'Close transaction details',
      }),
    );

    expect(
      screen.queryByRole('dialog', { name: 'Transaction Details' }),
    ).not.toBeInTheDocument();
    expect(transactionButton).toHaveFocus();
  });

  it('closes the details dialog with Escape and restores focus to its opener', async () => {
    const transaction = createTransaction({ reference: 'Escape appointment' });
    mockUseTransactions.mockReturnValue({
      data: { transactions: [transaction] },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useTransactions>);

    render(<BalanceOverview supplierId={1001} />);

    const user = userEvent.setup();
    const transactionButton = screen.getByRole('button', {
      name: /Escape appointment/,
    });
    await user.click(transactionButton);
    fireEvent(
      screen.getByRole('dialog', { name: 'Transaction Details' }),
      new Event('cancel', { bubbles: true, cancelable: true }),
    );

    expect(
      screen.queryByRole('dialog', { name: 'Transaction Details' }),
    ).not.toBeInTheDocument();
    expect(transactionButton).toHaveFocus();
  });

  it('moves focus to the selected filter when a fetch closes details and disables its opener', async () => {
    const transaction = createTransaction();
    mockUseTransactions.mockReturnValue(makeQueryResult([transaction]));
    const { rerender } = render(<BalanceOverview supplierId={1001} />);
    const user = userEvent.setup();
    const opener = screen.getByRole('button', { name: /REF-1/ });

    await user.click(opener);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    mockUseTransactions.mockReturnValue(
      makeQueryResult([transaction], { isFetching: true }),
    );
    rerender(<BalanceOverview supplierId={1001} />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toBeDisabled();
    const selectedFilter = screen.getByRole('button', {
      name: 'All',
      pressed: true,
    });
    expect(selectedFilter).toBeEnabled();
    expect(selectedFilter).toHaveFocus();
  });

  it('identifies retained results and closes details while a new filter loads', () => {
    const previousTransaction = createTransaction({
      reference: 'Previous filter appointment',
    });
    const selectedFilterTransaction = createTransaction({
      id: 'tx-new-filter',
      reference: 'Selected filter appointment',
    });
    let isFilterPending = false;
    mockUseTransactions.mockImplementation((_supplierId, filter) =>
      makeQueryResult(
        [
          filter === 'payouts' && !isFilterPending
            ? selectedFilterTransaction
            : previousTransaction,
        ],
        {
          isFetching: isFilterPending,
          isPlaceholderData: isFilterPending,
        },
      ),
    );

    const { rerender } = render(<BalanceOverview supplierId={1001} />);

    fireEvent.click(screen.getByText('Previous filter appointment'));
    expect(screen.getByText('Transaction Details')).toBeInTheDocument();

    isFilterPending = true;
    fireEvent.click(screen.getByText('Payouts'));

    expect(screen.getByRole('status')).toHaveTextContent(
      'Loading transactions... Showing previous results.',
    );
    expect(screen.queryByText('Transaction Details')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Previous filter appointment'));
    expect(screen.queryByText('Transaction Details')).not.toBeInTheDocument();

    isFilterPending = false;
    rerender(<BalanceOverview supplierId={1001} />);

    expect(screen.getByText('Selected filter appointment')).toBeInTheDocument();
    expect(screen.queryByText('Transaction Details')).not.toBeInTheDocument();
  });
});
