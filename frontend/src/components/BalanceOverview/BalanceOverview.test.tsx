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
      size: 10,
      totalElements: transactions.length,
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

    expect(
      screen.getByRole('status', { name: 'Loading transactions' }),
    ).toHaveTextContent('Loading transactions... Showing previous results.');
    expect(
      screen.getByRole('status', { name: 'Transaction result updates' }),
    ).toBeEmptyDOMElement();
    expect(screen.queryByText('Transaction Details')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Previous filter appointment'));
    expect(screen.queryByText('Transaction Details')).not.toBeInTheDocument();

    isFilterPending = false;
    rerender(<BalanceOverview supplierId={1001} />);

    expect(screen.getByText('Selected filter appointment')).toBeInTheDocument();
    expect(
      screen.getByRole('status', { name: 'Transaction result updates' }),
    ).toHaveTextContent('Payouts filter: 1 transaction on page 1 of 1.');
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

  it('politely announces empty filter results without moving focus', async () => {
    const transaction = createTransaction();
    mockUseTransactions.mockImplementation((_supplierId, filter, page) =>
      filter === 'payouts'
        ? makeQueryResult([], { page, totalPages: 0 })
        : makeQueryResult([transaction], { page }),
    );

    render(<BalanceOverview supplierId={1001} />);

    const announcement = screen.getByRole('status', {
      name: 'Transaction result updates',
    });
    expect(announcement).toBeEmptyDOMElement();

    const user = userEvent.setup();
    const payoutsFilter = screen.getByRole('button', { name: 'Payouts' });
    await user.click(payoutsFilter);

    expect(announcement).toHaveAttribute('aria-live', 'polite');
    expect(announcement).toHaveTextContent(
      'Payouts filter: no transactions found.',
    );
    expect(screen.getByText('No transactions found.')).toBeInTheDocument();
    expect(payoutsFilter).toHaveFocus();
  });

  it('announces successful filter and page results while retaining focus', async () => {
    const firstTransaction = createTransaction({ id: 'tx-first' });
    const secondTransaction = createTransaction({ id: 'tx-second' });
    mockUseTransactions.mockImplementation((_supplierId, _filter, page) =>
      makeQueryResult(
        page === 1
          ? [secondTransaction]
          : [firstTransaction, secondTransaction],
        { page, totalPages: 3 },
      ),
    );

    render(<BalanceOverview supplierId={1001} />);

    const user = userEvent.setup();
    const salesFilter = screen.getByRole('button', { name: 'Sales' });
    await user.click(salesFilter);

    const announcement = screen.getByRole('status', {
      name: 'Transaction result updates',
    });
    expect(announcement).toHaveTextContent(
      'Sales filter: 2 transactions on page 1 of 3.',
    );
    expect(salesFilter).toHaveFocus();

    const pageTwo = screen.getByRole('button', { name: 'Page 2' });
    await user.click(pageTwo);

    expect(announcement).toHaveTextContent(
      'Sales filter: 1 transaction on page 2 of 3.',
    );
    expect(pageTwo).toHaveFocus();
  });

  it('keeps failed filter changes assertive without announcing success', async () => {
    mockUseTransactions.mockImplementation((_supplierId, filter) =>
      makeQueryResult([], {
        isError: filter === 'payouts',
      }),
    );

    render(<BalanceOverview supplierId={1001} />);

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Payouts' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Unable to load transactions. Please try again.',
    );
    expect(
      screen.getByRole('status', { name: 'Transaction result updates' }),
    ).toBeEmptyDOMElement();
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
    expect(
      screen.getByRole('status', { name: 'Loading transactions' }),
    ).toHaveTextContent('Loading transactions...');
    expect(
      screen.getByRole('status', { name: 'Loading transactions' }),
    ).toHaveAttribute('aria-live', 'polite');
    expect(
      screen.getByRole('status', { name: 'Transaction result updates' }),
    ).toBeEmptyDOMElement();
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Page 1' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Payouts' })).toBeDisabled();
    fireEvent.click(screen.getByText('Previous page appointment'));
    expect(screen.queryByText('Transaction Details')).not.toBeInTheDocument();

    pageRequestPending = false;
    rerender(<BalanceOverview supplierId={1001} />);

    expect(screen.getByText('Next page appointment')).toBeInTheDocument();
    expect(
      screen.getByRole('status', { name: 'Transaction result updates' }),
    ).toHaveTextContent('All filter: 1 transaction on page 2 of 3.');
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
    expect(
      screen.getByRole('status', { name: 'Loading transactions' }),
    ).toHaveTextContent('Loading transactions...');
    expect(screen.getByRole('button', { name: 'Page 2' })).toBeDisabled();
  });
});
