import { useMemo } from 'react';
import type { TransactionEntry } from '../../types/transaction';
import {
  groupTransactionsByDate,
  formatCurrency,
  formatDate,
} from '../BalanceOverview/balanceUtils';
import { TransactionCard } from '../TransactionCard/TransactionCard';
import styles from './TransactionsList.module.css';

type TransactionsListProps = {
  transactions: TransactionEntry[];
  onTransactionClick: (transaction: TransactionEntry) => void;
};

export function TransactionsList({
  transactions,
  onTransactionClick,
}: TransactionsListProps) {
  // TODO: are these useMemo necessary for improving performance?
  // If so, if we remove then, do the App still work?
  const grouped = useMemo(
    () => groupTransactionsByDate(transactions),
    [transactions],
  );

  const undatedTransactions = useMemo(
    () =>
      transactions.filter((transaction) => transaction.fulfilmentDate === null),
    [transactions],
  );

  return (
    <div className={styles.list}>
      {Array.from(grouped.entries()).map(([date, group]) => (
        /* TODO: is data a unique enough key? */
        <div key={date} className={styles.dateGroup}>
          <div className={styles.dateHeader}>
            <span className={styles.dateLabel}>{formatDate(date)}</span>
            {group[0].dailyClosingBalance !== null && (
              <span className={styles.dateTotal}>
                {formatCurrency(group[0].dailyClosingBalance)}
              </span>
            )}
          </div>
          <div className={styles.cards}>
            {group.map((tx) => (
              <TransactionCard
                key={tx.id}
                transaction={tx}
                onClick={onTransactionClick}
              />
            ))}
          </div>
        </div>
      ))}
      {undatedTransactions.length > 0 && (
        <section aria-label="Undated transactions" className={styles.dateGroup}>
          <div className={styles.dateHeader}>
            <span className={styles.dateLabel}>Undated</span>
          </div>
          <div className={styles.cards}>
            {undatedTransactions.map((transaction) => (
              <TransactionCard
                key={transaction.id}
                transaction={transaction}
                onClick={onTransactionClick}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
