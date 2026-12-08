import { createTransaction } from '../../test/fixtures/transaction';
import { useTransactions } from '../../hooks/useTransactions';

export function makeQueryResult(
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
