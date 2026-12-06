import { useState, useMemo, useCallback, useEffect } from 'react';
import type {
  TransactionEntry,
  TransactionFilter,
} from '../../types/transaction';
import { useTransactions } from '../../hooks/useTransactions';
import { FilterTabs } from '../FilterTabs/FilterTabs';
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

  const { data, isLoading, isFetching, isError } = useTransactions(
    supplierId,
    filter,
    page,
  );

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
    },
    [filter, supplierId],
  );

  const handlePageChange = useCallback(
    (nextPage: number) => {
      setPagination({ supplierId, page: nextPage });
    },
    [supplierId],
  );

  const pageControls = data ? getPageControls(page, data.totalPages) : [];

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
          Loading transactions...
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
          />
        ) : (
          <div className={styles.state}>No transactions found.</div>
        ))}

      {pageControls.length > 0 && (
        <nav className={styles.pagination} aria-label="Transaction pagination">
          <button
            type="button"
            className={styles.pageButton}
            aria-label="Previous page"
            disabled={page === 0 || isBusy}
            onClick={() => handlePageChange(page - 1)}
          >
            Previous
          </button>
          {pageControls.map((pageControl, index) =>
            pageControl === null ? (
              <span
                key={`ellipsis-${index}`}
                className={styles.ellipsis}
                aria-hidden="true"
              >
                ...
              </span>
            ) : (
              <button
                key={pageControl}
                type="button"
                className={styles.pageButton}
                aria-label={`Page ${pageControl + 1}`}
                aria-current={pageControl === page ? 'page' : undefined}
                disabled={isBusy}
                onClick={() => handlePageChange(pageControl)}
              >
                {pageControl + 1}
              </button>
            ),
          )}
          <button
            type="button"
            className={styles.pageButton}
            aria-label="Next page"
            disabled={page >= (data?.totalPages ?? 0) - 1 || isBusy}
            onClick={() => handlePageChange(page + 1)}
          >
            Next
          </button>
        </nav>
      )}

      {selectedTransaction && (
        <TransactionDetails
          transaction={selectedTransaction}
          onClose={handleCloseDetails}
        />
      )}
    </div>
  );
}

function getPageControls(
  currentPage: number,
  totalPages: number,
): Array<number | null> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, page) => page);
  }

  const visiblePages = new Set([
    0,
    totalPages - 1,
    currentPage - 1,
    currentPage,
    currentPage + 1,
  ]);
  const pages = [...visiblePages]
    .filter((page) => page >= 0 && page < totalPages)
    .sort((left, right) => left - right);

  return pages.reduce<Array<number | null>>((controls, page, index) => {
    if (index > 0 && page - pages[index - 1] > 1) {
      controls.push(null);
    }
    controls.push(page);
    return controls;
  }, []);
}
