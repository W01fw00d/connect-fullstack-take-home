import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchTransactions } from '../api/transactions';
import type { TransactionFilter } from '../types/transaction';
import { useTransactions } from './useTransactions';

vi.mock('../api/transactions', () => ({
  fetchTransactions: vi.fn(),
}));

const mockFetchTransactions = vi.mocked(fetchTransactions);

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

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

  it.each([
    ['all', undefined],
    ['sales', 'ORDER'],
    ['balance_payments', 'PAYIN'],
    ['payouts', 'PAYOUT'],
    ['other', 'OTHER'],
  ] satisfies Array<[TransactionFilter, string | undefined]>)(
    'maps the %s filter to the %s transaction type',
    async (filter, type) => {
      mockFetchTransactions.mockResolvedValue({ transactions: [] });

      const { result } = renderHook(() => useTransactions(1001, filter), {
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

  it('exposes loading until the network request succeeds', async () => {
    mockFetchTransactions.mockImplementation(
      () =>
        new Promise((resolve) =>
          setTimeout(() => resolve({ transactions: [] }), 50),
        ),
    );

    const { result } = renderHook(() => useTransactions(1001, 'all'), {
      wrapper: createWrapper(),
    });

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
  });

  it('exposes an error when the network request fails', async () => {
    mockFetchTransactions.mockRejectedValue(new Error('Network unavailable'));

    const { result } = renderHook(() => useTransactions(1001, 'all'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
