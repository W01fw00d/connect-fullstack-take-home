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
  onTransactionClick: (
    transaction: TransactionEntry,
    opener: HTMLButtonElement,
  ) => void;
  isDisabled?: boolean;
};

export function TransactionsList({
  transactions,
  onTransactionClick,
  isDisabled = false,
}: TransactionsListProps) {
  // TODO: are these useMemo necessary for improving performance?
  // If so, if we remove then, do the App still work?
  const grouped = useMemo(
    () => groupTransactionsByDate(transactions),
    [transactions],
  );

  return (
    <div className={styles.list}>
      {Array.from(grouped.entries()).map(([date, group]) => (
        <div key={date} className={styles.dateGroup}>
          <div className={styles.dateHeader}>
            <span className={styles.dateLabel}>{formatDate(date)}</span>
            <span className={styles.dateTotal}>
              {formatCurrency(group[0].dailyClosingBalance)}
            </span>
          </div>
          <div className={styles.cards}>
            {group.map((tx) => (
              <TransactionCard
                key={tx.id}
                transaction={tx}
                onClick={onTransactionClick}
                isDisabled={isDisabled}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
