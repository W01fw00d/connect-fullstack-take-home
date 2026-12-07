import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import type {
  TransactionEntry,
  TransactionFilter,
} from '../../types/transaction';
import { useTransactions } from '../../hooks/useTransactions';
import { FilterTabs } from '../FilterTabs/FilterTabs';
import { PageNavigation } from '../PageNavigation/PageNavigation';
import { TransactionsList } from '../TransactionsList/TransactionsList';
import { TransactionDetails } from '../TransactionDetails/TransactionDetails';
import styles from './BalanceOverview.module.css';

type BalanceOverviewProps = {
  supplierId: number;
};

export function BalanceOverview({ supplierId }: BalanceOverviewProps) {
  const [filter, setFilter] = useState<TransactionFilter>('all');
  const [pagination, setPagination] = useState({ supplierId, page: 0 });
  const [selection, setSelection] = useState<{
    transaction: TransactionEntry;
    opener: HTMLButtonElement;
  } | null>(null);
  const activeFilterRef = useRef<HTMLButtonElement>(null);

  const page = pagination.supplierId === supplierId ? pagination.page : 0;
  useEffect(() => {
    setPagination({ supplierId, page: 0 });
  }, [supplierId]);

  const { data, isLoading, isFetching, isError, isPlaceholderData, refetch } =
    useTransactions(supplierId, filter, page);

  const transactions = useMemo(() => data?.transactions ?? [], [data]);
  const isBusy = isLoading || isFetching;
  const totalElements = data?.totalElements ?? transactions.length;
  const resultPage = data?.page ?? page;
  const pageSize = data?.size ?? 10;
  const firstResult =
    totalElements > 0 && transactions.length > 0
      ? resultPage * pageSize + 1
      : 0;
  const lastResult = firstResult
    ? Math.min(firstResult + transactions.length - 1, totalElements)
    : 0;

  const handleTransactionClick = useCallback(
    (transaction: TransactionEntry, opener: HTMLButtonElement) => {
      setSelection({ transaction, opener });
    },
    [],
  );

  const handleCloseDetails = useCallback(() => {
    setSelection(null);
  }, []);

  const handleFilterChange = useCallback(
    (nextFilter: TransactionFilter) => {
      if (nextFilter === filter) return;
      setFilter(nextFilter);
      setPagination({ supplierId, page: 0 });
      setSelection(null);
    },
    [filter, supplierId],
  );

  useEffect(() => {
    if (isBusy) {
      setSelection(null);
    }
  }, [isBusy]);

  const handlePageChange = useCallback(
    (nextPage: number) => {
      if (isError && nextPage === page) {
        void refetch();
        return;
      }
      setPagination({ supplierId, page: nextPage });
    },
    [isError, page, refetch, supplierId],
  );

  return (
    <main className={styles.container}>
      <h1 className={styles.heading}>Balance Overview</h1>

      <FilterTabs
        activeFilter={filter}
        activeFilterRef={activeFilterRef}
        disabled={isBusy}
        onFilterChange={handleFilterChange}
      />
      {isBusy && (
        <div className={styles.state} role="status" aria-live="polite">
          {isPlaceholderData
            ? 'Loading transactions... Showing previous results.'
            : 'Loading transactions...'}
        </div>
      )}
      {isError && (
        <div className={styles.state} role="alert">
          Unable to load transactions. Please try again.
        </div>
      )}

      {data &&
        (transactions.length > 0 ? (
          <TransactionsList
            transactions={transactions}
            onTransactionClick={handleTransactionClick}
            isDisabled={isBusy}
          />
        ) : (
          <div className={styles.state}>No transactions found.</div>
        ))}

      {data && (
        <div className={styles.navigationBar}>
          {!isPlaceholderData && (
            <p className={styles.resultRange}>
              Showing {firstResult}–{lastResult} of {totalElements} transactions
            </p>
          )}
          <PageNavigation
            currentPage={isError ? data.page : page}
            totalPages={data.totalPages}
            disabled={isBusy}
            onPageChange={handlePageChange}
          />
        </div>
      )}

      {selection && !isBusy && (
        <TransactionDetails
          transaction={selection.transaction}
          opener={selection.opener}
          fallbackFocusRef={activeFilterRef}
          onClose={handleCloseDetails}
        />
      )}
    </main>
  );
}
