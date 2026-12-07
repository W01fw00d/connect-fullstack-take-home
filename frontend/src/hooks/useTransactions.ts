import { useEffect, useState } from 'react';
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

  const query = useQuery<TransactionListResponse>({
    queryKey: ['transactions', supplierId, filter, page],
    queryFn: ({ signal }) =>
      fetchTransactions({ supplierId, type, page, signal }),
    placeholderData: (previousData) => previousData,
    refetchOnWindowFocus: false,
  });

  const [lastSuccessfulData, setLastSuccessfulData] =
    useState<TransactionListResponse>();

  useEffect(() => {
    if (query.data && !query.isPlaceholderData) {
      setLastSuccessfulData(query.data);
    }
  }, [query.data, query.isPlaceholderData]);

  return {
    ...query,
    data: query.data ?? lastSuccessfulData,
  };
}
