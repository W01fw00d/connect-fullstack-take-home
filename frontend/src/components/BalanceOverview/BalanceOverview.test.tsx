import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTransaction } from '../../test/fixtures/transaction';
import { useTransactions } from '../../hooks/useTransactions';
import { BalanceOverview } from './BalanceOverview';

vi.mock('../../hooks/useTransactions', () => ({
  useTransactions: vi.fn(),
}));

const mockUseTransactions = vi.mocked(useTransactions);

function makeQueryResult(
  transactions: ReturnType<typeof createTransaction>[] = [],
  options: {
    page?: number;
    size?: number;
    totalElements?: number;
    totalPages?: number;
    isLoading?: boolean;
    isFetching?: boolean;
    isPlaceholderData?: boolean;
    isError?: boolean;
    refetch?: () => void;
  } = {},
) {
  const {
    page = 0,
    size = 10,
    totalElements = transactions.length,
    totalPages = 1,
    isLoading,
    isFetching,
    isPlaceholderData,
    isError,
    refetch,
  } = options;

  return {
    data: {
      transactions,
      page,
      size,
      totalElements,
      totalPages,
    },
    isLoading: isLoading ?? false,
    isFetching: isFetching ?? false,
    isPlaceholderData: isPlaceholderData ?? false,
    isError: isError ?? false,
    refetch,
  } as unknown as ReturnType<typeof useTransactions>;
}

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

  it('navigates transaction pages and resets to page zero when the filter changes', () => {
    mockUseTransactions.mockReturnValue({
      data: {
        transactions: [],
        page: 0,
        size: 10,
        totalElements: 25,
        totalPages: 3,
      },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useTransactions>);

    render(<BalanceOverview supplierId={1001} />);

    const pagination = screen.getByRole('navigation', {
      name: 'Transaction pagination',
    });
    expect(
      within(pagination).getByRole('button', { name: 'Page 1' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(
      within(pagination).getByRole('button', { name: 'Previous page' }),
    ).toBeDisabled();

    fireEvent.click(
      within(pagination).getByRole('button', { name: 'Next page' }),
    );
    expect(mockUseTransactions).toHaveBeenLastCalledWith(1001, 'all', 1);
    fireEvent.click(screen.getByText('All'));
    expect(mockUseTransactions).toHaveBeenLastCalledWith(1001, 'all', 1);
    fireEvent.click(within(pagination).getByRole('button', { name: 'Page 3' }));
    expect(mockUseTransactions).toHaveBeenLastCalledWith(1001, 'all', 2);
    expect(
      within(pagination).getByRole('button', { name: 'Next page' }),
    ).toBeDisabled();

    fireEvent.click(screen.getByText('Payouts'));
    expect(mockUseTransactions).toHaveBeenLastCalledWith(1001, 'payouts', 0);
  });

  it('updates the visible transaction range for page and filter results', async () => {
    const makeTransactions = (firstIndex: number, count: number) =>
      Array.from({ length: count }, (_, index) =>
        createTransaction({
          id: `tx-${firstIndex + index}`,
          reference: `Transaction ${firstIndex + index}`,
        }),
      );

    mockUseTransactions.mockImplementation((_supplierId, filter, page) => {
      if (filter === 'sales') {
        return makeQueryResult(makeTransactions(1, 3), {
          totalElements: 3,
        });
      }

      if (page === 1) {
        return makeQueryResult(makeTransactions(11, 10), {
          page,
          totalElements: 25,
          totalPages: 3,
        });
      }

      if (page === 2) {
        return makeQueryResult(makeTransactions(21, 5), {
          page,
          totalElements: 25,
          totalPages: 3,
        });
      }

      return makeQueryResult(makeTransactions(1, 10), {
        totalElements: 25,
        totalPages: 3,
      });
    });

    render(<BalanceOverview supplierId={1001} />);

    const user = userEvent.setup();
    expect(
      screen.getByText('Showing 1–10 of 25 transactions'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Page 2' }));
    expect(
      screen.getByText('Showing 11–20 of 25 transactions'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Page 3' }));
    expect(
      screen.getByText('Showing 21–25 of 25 transactions'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Sales' }));
    expect(
      screen.getByText('Showing 1–3 of 3 transactions'),
    ).toBeInTheDocument();
  });

  it('shows an empty visible range when the selected filter has no matches', () => {
    mockUseTransactions.mockReturnValue(makeQueryResult([], { totalPages: 0 }));

    render(<BalanceOverview supplierId={1001} />);

    expect(
      screen.getByText('Showing 0–0 of 0 transactions'),
    ).toBeInTheDocument();
  });

  it('calculates the visible range from a non-default page size', () => {
    const transactions = Array.from({ length: 3 }, (_, index) =>
      createTransaction({ id: `tx-${index + 6}` }),
    );
    mockUseTransactions.mockReturnValue(
      makeQueryResult(transactions, {
        page: 1,
        size: 5,
        totalElements: 8,
        totalPages: 2,
      }),
    );

    render(<BalanceOverview supplierId={1001} />);

    expect(
      screen.getByText('Showing 6–8 of 8 transactions'),
    ).toBeInTheDocument();
  });

  it('resets to page zero when the supplier changes', () => {
    mockUseTransactions.mockReturnValue(makeQueryResult([], { totalPages: 4 }));

    const { rerender } = render(<BalanceOverview supplierId={1001} />);
    fireEvent.click(screen.getByRole('button', { name: 'Page 2' }));

    rerender(<BalanceOverview supplierId={2002} />);
    expect(mockUseTransactions).toHaveBeenLastCalledWith(2002, 'all', 0);

    rerender(<BalanceOverview supplierId={1001} />);
    expect(mockUseTransactions).toHaveBeenLastCalledWith(1001, 'all', 0);
  });

  it('keeps page numbers bounded and marks the active page accessibly', () => {
    mockUseTransactions.mockReturnValue(
      makeQueryResult([], { totalPages: 30 }),
    );

    render(<BalanceOverview supplierId={1001} />);

    const pagination = screen.getByRole('navigation', {
      name: 'Transaction pagination',
    });
    for (let page = 0; page < 15; page += 1) {
      fireEvent.click(
        within(pagination).getByRole('button', { name: 'Next page' }),
      );
    }

    expect(
      within(pagination).getByRole('button', { name: 'Page 16' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(
      within(pagination).getByRole('button', { name: 'Page 30' }),
    ).toBeInTheDocument();
    expect(
      within(pagination).queryByRole('button', { name: 'Page 10' }),
    ).not.toBeInTheDocument();
    expect(within(pagination).getAllByRole('button')).toHaveLength(7);
    expect(within(pagination).getAllByText('...')).toHaveLength(2);
  });

  it('keeps the previous page visible while loading and replaces it on success', () => {
    const previousPageTransaction = createTransaction({
      reference: 'Previous page appointment',
    });
    const nextPageTransaction = createTransaction({
      id: 'tx-2',
      reference: 'Next page appointment',
    });
    let pageRequestPending = false;
    mockUseTransactions.mockImplementation((_supplierId, _filter, page) =>
      makeQueryResult(
        pageRequestPending && page > 0
          ? [previousPageTransaction]
          : [page === 0 ? previousPageTransaction : nextPageTransaction],
        {
          page,
          totalPages: 3,
          isLoading: pageRequestPending && page > 0,
          isFetching: pageRequestPending && page > 0,
        },
      ),
    );

    const { rerender } = render(<BalanceOverview supplierId={1001} />);
    fireEvent.click(screen.getByText('Previous page appointment'));
    expect(screen.getByText('Transaction Details')).toBeInTheDocument();

    pageRequestPending = true;
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));

    expect(screen.getByText('Previous page appointment')).toBeInTheDocument();
    expect(screen.queryByText('Transaction Details')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Loading transactions...',
    );
    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Page 1' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Payouts' })).toBeDisabled();
    fireEvent.click(screen.getByText('Previous page appointment'));
    expect(screen.queryByText('Transaction Details')).not.toBeInTheDocument();

    pageRequestPending = false;
    rerender(<BalanceOverview supplierId={1001} />);

    expect(screen.getByText('Next page appointment')).toBeInTheDocument();
    expect(
      screen.queryByText('Previous page appointment'),
    ).not.toBeInTheDocument();
  });

  it('shows a clear error state when a transaction request fails', () => {
    mockUseTransactions.mockReturnValue(makeQueryResult([], { isError: true }));

    render(<BalanceOverview supplierId={1001} />);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Unable to load transactions. Please try again.',
    );
  });

  it('keeps previous rows visible after a page failure and during its retry', () => {
    const previousPageTransaction = createTransaction({
      reference: 'Previous page appointment',
    });
    let retryPending = false;
    const refetch = vi.fn(() => {
      retryPending = true;
    });
    mockUseTransactions.mockImplementation((_supplierId, _filter, page) =>
      makeQueryResult([previousPageTransaction], {
        page: 0,
        totalPages: 3,
        isError: page === 1 && !retryPending,
        isLoading: retryPending,
        isFetching: retryPending,
        refetch,
      }),
    );

    const { rerender } = render(<BalanceOverview supplierId={1001} />);
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));

    expect(screen.getByText('Previous page appointment')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Unable to load transactions. Please try again.',
    );
    const pagination = screen.getByRole('navigation', {
      name: 'Transaction pagination',
    });
    expect(
      within(pagination).getByRole('button', { name: 'Page 1' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(
      within(pagination).getByRole('button', { name: 'Page 2' }),
    ).toBeEnabled();

    fireEvent.click(within(pagination).getByRole('button', { name: 'Page 2' }));

    expect(refetch).toHaveBeenCalledOnce();
    rerender(<BalanceOverview supplierId={1001} />);

    expect(screen.getByText('Previous page appointment')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Loading transactions...',
    );
    expect(screen.getByRole('button', { name: 'Page 2' })).toBeDisabled();
  });
});
