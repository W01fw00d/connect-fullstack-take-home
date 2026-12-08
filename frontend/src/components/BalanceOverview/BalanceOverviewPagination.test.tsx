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

describe('BalanceOverview pagination', () => {
  afterEach(() => {
    vi.resetAllMocks();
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
