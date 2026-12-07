import type { TransactionEntry } from '../../types/transaction';
import { formatCurrency } from '../BalanceOverview/balanceUtils';
import { StatusBadge } from '../ui/statusBadge/StatusBadge';
import { getStatusLabel } from '../ui/statusBadge/statusBadgeUtils';
import { getTransactionDisplay } from './transactionCardUtils';
import styles from './TransactionCard.module.css';

type TransactionCardProps = {
  transaction: TransactionEntry;
  onClick: (transaction: TransactionEntry, opener: HTMLButtonElement) => void;
  isDisabled?: boolean;
};

export function TransactionCard({
  transaction,
  onClick,
  isDisabled = false,
}: TransactionCardProps) {
  const display = getTransactionDisplay(transaction.type, transaction.status);
  const isNegative = transaction.amount < 0;
  const identifier =
    transaction.reference || transaction.description || transaction.id;
  const accessibleName = `Open ${display.label.toLowerCase()} transaction ${identifier}, amount ${formatCurrency(transaction.amount)}, status ${getStatusLabel(transaction.status)}`;

  return (
    <button
      type="button"
      className={styles.card}
      aria-label={accessibleName}
      disabled={isDisabled}
      onClick={(event) => onClick(transaction, event.currentTarget)}
    >
      <span className={styles.icon} aria-hidden="true">
        {display.icon}
      </span>
      <span className={styles.content}>
        <span className={styles.label}>{display.label}</span>
        <span className={styles.detail}>
          {transaction.reference || transaction.description}
        </span>
      </span>
      <span className={styles.right}>
        <span
          className={`${styles.amount} ${isNegative ? styles.negative : ''}`}
        >
          {formatCurrency(transaction.amount)}
        </span>
        <StatusBadge status={transaction.status} />
      </span>
    </button>
  );
}
