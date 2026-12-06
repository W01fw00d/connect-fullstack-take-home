import { useState, useMemo, useCallback } from 'react';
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
  const [selectedTransaction, setSelectedTransaction] =
    useState<TransactionEntry | null>(null);

  const { data, isLoading, isError } = useTransactions(supplierId, filter);

  // TODO: is this useMemo necessary?
  // The hook could just return transactions directly, instead of the whole data
  // If we remove this use Memo, do the App still work?
  const transactions = useMemo(() => data?.transactions ?? [], [data]);

  const handleTransactionClick = useCallback((tx: TransactionEntry) => {
    setSelectedTransaction(tx);
  }, []);

  const handleCloseDetails = useCallback(() => {
    setSelectedTransaction(null);
  }, []);

  return (
    <div className={styles.container}>
      <div className={styles.heading}>Balance Overview</div>

      <FilterTabs activeFilter={filter} onFilterChange={setFilter} />
      {/* TODO: use Suspense? */}
      {isLoading && <div className={styles.state}>Loading transactions...</div>}

      {isError && (
        <div className={styles.state}>Unable to load transactions.</div>
      )}

      {!isLoading && !isError && transactions.length === 0 && (
        <div className={styles.state}>No transactions found.</div>
      )}

      {!isLoading && !isError && transactions.length > 0 && (
        <TransactionsList
          transactions={transactions}
          onTransactionClick={handleTransactionClick}
        />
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
