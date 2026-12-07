import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchTransactions } from '../api/transactions';
import type {
  TransactionFilter,
  TransactionListResponse,
} from '../types/transaction';
import { useTransactions } from './useTransactions';

vi.mock('../api/transactions', () => ({
  fetchTransactions: vi.fn(),
}));

const mockFetchTransactions = vi.mocked(fetchTransactions);

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return function Wrapper({ children }: PropsWithChildren) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

function createWrapperWithClient(queryClient: QueryClient) {
  return function Wrapper({ children }: PropsWithChildren) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

describe('useTransactions', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  const emptyPage = {
    transactions: [],
    page: 0,
    size: 10,
    totalElements: 0,
    totalPages: 0,
  };

  it.each([
    ['all', undefined],
    ['sales', 'ORDER'],
    ['balance_payments', 'PAYIN'],
    ['payouts', 'PAYOUT'],
    ['other', 'OTHER'],
  ] satisfies Array<[TransactionFilter, string | undefined]>)(
    'maps the %s filter to the %s transaction type',
    async (filter, type) => {
      mockFetchTransactions.mockResolvedValue(emptyPage);

      const { result } = renderHook(() => useTransactions(1001, filter, 0), {
        wrapper: createWrapper(),
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockFetchTransactions).toHaveBeenCalledWith(
        expect.objectContaining({
          supplierId: 1001,
          type,
        }),
      );
    },
  );

  it('requests the selected zero-based page for its supplier and filter', async () => {
    mockFetchTransactions.mockResolvedValue(emptyPage);

    const { result } = renderHook(() => useTransactions(1001, 'payouts', 2), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockFetchTransactions).toHaveBeenCalledWith(
      expect.objectContaining({
        supplierId: 1001,
        type: 'PAYOUT',
        page: 2,
      }),
    );
  });

  it('caches transaction results separately by supplier, filter, and page', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    mockFetchTransactions.mockImplementation(({ supplierId, type, page }) =>
      Promise.resolve({
        transactions: [],
        page,
        size: 10,
        totalElements: supplierId * 100 + page + (type === 'ORDER' ? 1 : 0),
        totalPages: 4,
      }),
    );

    const initialProps: {
      supplierId: number;
      filter: TransactionFilter;
      page: number;
    } = { supplierId: 1001, filter: 'all', page: 0 };
    const { result, rerender } = renderHook(
      ({ supplierId, filter, page }) =>
        useTransactions(supplierId, filter, page),
      {
        initialProps,
        wrapper: createWrapperWithClient(queryClient),
      },
    );

    await waitFor(() => expect(result.current.isFetching).toBe(false));
    rerender({ supplierId: 1001, filter: 'all', page: 1 });
    await waitFor(() => expect(result.current.data?.page).toBe(1));
    await waitFor(() => expect(result.current.isFetching).toBe(false));
    rerender({ supplierId: 1001, filter: 'sales', page: 1 });
    await waitFor(() =>
      expect(result.current.data?.totalElements).toBe(100102),
    );
    await waitFor(() => expect(result.current.isFetching).toBe(false));
    rerender({ supplierId: 1002, filter: 'sales', page: 1 });
    await waitFor(() =>
      expect(result.current.data?.totalElements).toBe(100202),
    );
    await waitFor(() => expect(result.current.isFetching).toBe(false));

    expect(queryClient.getQueryData(['transactions', 1001, 'all', 0])).toEqual(
      expect.objectContaining({ page: 0, totalElements: 100100 }),
    );
    expect(queryClient.getQueryData(['transactions', 1001, 'all', 1])).toEqual(
      expect.objectContaining({ page: 1, totalElements: 100101 }),
    );
    expect(
      queryClient.getQueryData(['transactions', 1001, 'sales', 1]),
    ).toEqual(expect.objectContaining({ page: 1, totalElements: 100102 }));
    expect(
      queryClient.getQueryData(['transactions', 1002, 'sales', 1]),
    ).toEqual(expect.objectContaining({ page: 1, totalElements: 100202 }));
    expect(mockFetchTransactions).toHaveBeenCalledTimes(4);
  });

  it('keeps the previous page visible while a new page request is pending', async () => {
    let resolveSecondPage: ((response: typeof emptyPage) => void) | undefined;
    mockFetchTransactions.mockImplementation(({ page }) =>
      page === 0
        ? Promise.resolve(emptyPage)
        : new Promise((resolve) => {
            resolveSecondPage = resolve;
          }),
    );

    const { result, rerender } = renderHook(
      ({ page }) => useTransactions(1001, 'all', page),
      { initialProps: { page: 0 }, wrapper: createWrapper() },
    );

    await waitFor(() => expect(result.current.isFetching).toBe(false));
    rerender({ page: 1 });

    expect(result.current.isFetching).toBe(true);
    expect(result.current.data?.page).toBe(0);

    await act(async () => {
      resolveSecondPage?.({
        ...emptyPage,
        page: 1,
        totalElements: 11,
        totalPages: 2,
      });
    });
    await waitFor(() => expect(result.current.data?.page).toBe(1));
    expect(result.current.isFetching).toBe(false);
  });

  it('retains the last successful response when a page request fails', async () => {
    const previousPage = {
      ...emptyPage,
      totalElements: 11,
      totalPages: 2,
    };
    mockFetchTransactions.mockImplementation(({ page }) =>
      page === 0
        ? Promise.resolve(previousPage)
        : Promise.reject(new Error('Network unavailable')),
    );

    const { result, rerender } = renderHook(
      ({ page }) => useTransactions(1001, 'all', page),
      { initialProps: { page: 0 }, wrapper: createWrapper() },
    );

    await waitFor(() => expect(result.current.isFetching).toBe(false));
    rerender({ page: 1 });
    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.data).toEqual(previousPage);
  });

  it.each([
    ['supplier', 1002, 'all'],
    ['filter', 1001, 'sales'],
  ] satisfies Array<[string, number, TransactionFilter]>)(
    'does not retain previous results when a request for a different %s fails',
    async (_scope, supplierId, filter) => {
      mockFetchTransactions
        .mockResolvedValueOnce(emptyPage)
        .mockRejectedValueOnce(new Error('Network unavailable'));

      const { result, rerender } = renderHook(
        (props: { supplierId: number; filter: TransactionFilter }) =>
          useTransactions(props.supplierId, props.filter, 0),
        {
          initialProps: { supplierId: 1001, filter: 'all' },
          wrapper: createWrapper(),
        },
      );

      await waitFor(() => expect(result.current.data).toEqual(emptyPage));
      rerender({ supplierId, filter });
      await waitFor(() => expect(result.current.isError).toBe(true));

      expect(result.current.data).toBeUndefined();
    },
  );

  it('keeps previous data while supplier and filter results are loading', async () => {
    let resolveSalesFilter:
      ((response: TransactionListResponse) => void) | undefined;
    let resolveNewSupplier:
      ((response: TransactionListResponse) => void) | undefined;
    mockFetchTransactions.mockImplementation(({ supplierId, type }) => {
      if (supplierId === 1001 && type === undefined) {
        return Promise.resolve({
          ...emptyPage,
          totalElements: 10,
          totalPages: 1,
        });
      }
      if (supplierId === 1001) {
        return new Promise((resolve) => {
          resolveSalesFilter = resolve;
        });
      }
      return new Promise((resolve) => {
        resolveNewSupplier = resolve;
      });
    });

    const initialProps: {
      supplierId: number;
      filter: TransactionFilter;
      page: number;
    } = { supplierId: 1001, filter: 'all', page: 0 };
    const { result, rerender } = renderHook(
      ({ supplierId, filter, page }) =>
        useTransactions(supplierId, filter, page),
      {
        initialProps,
        wrapper: createWrapper(),
      },
    );

    await waitFor(() => expect(result.current.data?.totalElements).toBe(10));
    rerender({ supplierId: 1001, filter: 'sales', page: 0 });

    expect(result.current.isFetching).toBe(true);
    expect(result.current.data?.totalElements).toBe(10);

    await act(async () => {
      resolveSalesFilter?.({
        ...emptyPage,
        totalElements: 20,
        totalPages: 2,
      });
    });
    await waitFor(() => expect(result.current.data?.totalElements).toBe(20));
    await waitFor(() => expect(result.current.isFetching).toBe(false));

    rerender({ supplierId: 1002, filter: 'sales', page: 0 });

    expect(result.current.isFetching).toBe(true);
    expect(result.current.data?.totalElements).toBe(20);

    await act(async () => {
      resolveNewSupplier?.({
        ...emptyPage,
        totalElements: 30,
        totalPages: 3,
      });
    });
    await waitFor(() => expect(result.current.data?.totalElements).toBe(30));
  });

  it('exposes loading until the network request succeeds', async () => {
    mockFetchTransactions.mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve(emptyPage), 50)),
    );

    const { result } = renderHook(() => useTransactions(1001, 'all', 0), {
      wrapper: createWrapper(),
    });

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
  });

  it('exposes an error when the network request fails', async () => {
    mockFetchTransactions.mockRejectedValue(new Error('Network unavailable'));

    const { result } = renderHook(() => useTransactions(1001, 'all', 0), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
