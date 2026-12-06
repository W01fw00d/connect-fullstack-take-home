import { useQuery } from '@tanstack/react-query';
import { fetchTransactions } from '../api/transactions';
import type {
  TransactionFilter,
  TransactionType,
  TransactionListResponse,
} from '../types/transaction';

const filterToType: Record<TransactionFilter, TransactionType | undefined> = {
  all: undefined,
  sales: 'ORDER',
  balance_payments: 'PAYIN',
  payouts: 'PAYOUT',
  other: 'OTHER',
};

export function useTransactions(
  supplierId: number,
  filter: TransactionFilter,
  page: number,
) {
  const type = filterToType[filter];

  return useQuery<TransactionListResponse>({
    queryKey: ['transactions', supplierId, filter, page],
    queryFn: ({ signal }) =>
      fetchTransactions({ supplierId, type, page, signal }),
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[1] === supplierId &&
      previousQuery.queryKey[2] === filter
        ? previousData
        : undefined,
    refetchOnWindowFocus: false,
  });
}
