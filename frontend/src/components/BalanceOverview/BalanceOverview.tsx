import { useState, useMemo, useCallback, useEffect } from 'react';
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
  const [selectedTransaction, setSelectedTransaction] =
    useState<TransactionEntry | null>(null);

  const page = pagination.supplierId === supplierId ? pagination.page : 0;
  useEffect(() => {
    setPagination({ supplierId, page: 0 });
  }, [supplierId]);

  const { data, isLoading, isFetching, isError, isPlaceholderData, refetch } =
    useTransactions(supplierId, filter, page);

  const transactions = useMemo(() => data?.transactions ?? [], [data]);
  const isBusy = isLoading || isFetching;

  const handleTransactionClick = useCallback((tx: TransactionEntry) => {
    setSelectedTransaction(tx);
  }, []);

  const handleCloseDetails = useCallback(() => {
    setSelectedTransaction(null);
  }, []);

  const handleFilterChange = useCallback(
    (nextFilter: TransactionFilter) => {
      if (nextFilter === filter) return;
      setFilter(nextFilter);
      setPagination({ supplierId, page: 0 });
      setSelectedTransaction(null);
    },
    [filter, supplierId],
  );

  useEffect(() => {
    if (isBusy) {
      setSelectedTransaction(null);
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
    <div className={styles.container}>
      <div className={styles.heading}>Balance Overview</div>

      <FilterTabs
        activeFilter={filter}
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

      {!isLoading &&
        data &&
        (transactions.length > 0 ? (
          <TransactionsList
            transactions={transactions}
            onTransactionClick={handleTransactionClick}
            isDisabled={isBusy}
          />
        ) : (
          <div className={styles.state}>No transactions found.</div>
        ))}

      <PageNavigation
        currentPage={isError && data ? data.page : page}
        totalPages={data?.totalPages ?? 0}
        disabled={isBusy}
        onPageChange={handlePageChange}
      />

      {selectedTransaction && !isBusy && (
        <TransactionDetails
          transaction={selectedTransaction}
          onClose={handleCloseDetails}
        />
      )}
    </div>
  );
}
