import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import type {
  TransactionEntry,
  TransactionFilter,
} from '../../types/transaction';
import { useTransactions } from '../../hooks/useTransactions';
import { getBalanceFilterItems } from './balanceUtils';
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
  const pendingResultAnnouncementRef = useRef<{
    supplierId: number;
    filter: TransactionFilter;
    page: number;
  } | null>(null);
  const [resultAnnouncement, setResultAnnouncement] = useState('');

  const page = pagination.supplierId === supplierId ? pagination.page : 0;
  useEffect(() => {
    setPagination({ supplierId, page: 0 });
  }, [supplierId]);

  const { data, isLoading, isFetching, isError, isPlaceholderData, refetch } =
    useTransactions(supplierId, filter, page);

  const transactions = useMemo(() => data?.transactions ?? [], [data]);
  const isBusy = isLoading || isFetching;

  useEffect(() => {
    const pendingAnnouncement = pendingResultAnnouncementRef.current;
    if (!pendingAnnouncement) return;

    if (
      pendingAnnouncement.supplierId !== supplierId ||
      pendingAnnouncement.filter !== filter ||
      pendingAnnouncement.page !== page
    ) {
      pendingResultAnnouncementRef.current = null;
      return;
    }

    if (isError) {
      pendingResultAnnouncementRef.current = null;
      return;
    }

    if (isBusy || isPlaceholderData || !data) return;

    const filterLabel =
      getBalanceFilterItems().find((item) => item.value === filter)?.label ??
      filter;
    const resultCount = transactions.length;
    pendingResultAnnouncementRef.current = null;
    setResultAnnouncement(
      resultCount === 0
        ? `${filterLabel} filter: no transactions found.`
        : `${filterLabel} filter: ${resultCount} transaction${resultCount === 1 ? '' : 's'} on page ${page + 1} of ${data.totalPages}.`,
    );
  }, [
    data,
    filter,
    isBusy,
    isError,
    isPlaceholderData,
    page,
    supplierId,
    transactions,
  ]);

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
      pendingResultAnnouncementRef.current = {
        supplierId,
        filter: nextFilter,
        page: 0,
      };
      setResultAnnouncement('');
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
      if (nextPage === page) return;
      pendingResultAnnouncementRef.current = {
        supplierId,
        filter,
        page: nextPage,
      };
      setResultAnnouncement('');
      setPagination({ supplierId, page: nextPage });
    },
    [filter, isError, page, refetch, supplierId],
  );

  return (
    <main className={styles.container}>
      <h1 className={styles.heading}>Balance Overview</h1>
      <div
        className={styles.visuallyHidden}
        role="status"
        aria-live="polite"
        aria-atomic="true"
        aria-label="Transaction result updates"
      >
        {resultAnnouncement}
      </div>

      <FilterTabs
        activeFilter={filter}
        activeFilterRef={activeFilterRef}
        disabled={isBusy}
        onFilterChange={handleFilterChange}
      />
      {isBusy && (
        <div
          className={styles.state}
          role="status"
          aria-live="polite"
          aria-label="Loading transactions"
        >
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

      <PageNavigation
        currentPage={isError && data ? data.page : page}
        totalPages={data?.totalPages ?? 0}
        disabled={isBusy}
        onPageChange={handlePageChange}
      />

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
