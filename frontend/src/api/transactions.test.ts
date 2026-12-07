import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchTransactions } from './transactions';

describe('fetchTransactions', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends the supplier, selected filter, and zero-based page in the request', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        transactions: [],
        page: 2,
        size: 10,
        totalElements: 25,
        totalPages: 3,
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await fetchTransactions({
      supplierId: 1001,
      type: 'PAYOUT',
      page: 2,
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/suppliers/1001/transactions?type=PAYOUT&page=2',
      expect.any(Object),
    );
  });
});
