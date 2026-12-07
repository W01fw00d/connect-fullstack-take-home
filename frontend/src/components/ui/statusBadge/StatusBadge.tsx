import type { TransactionStatus } from '../../../types/transaction';
import { getStatusLabel } from './statusBadgeUtils';
import styles from './StatusBadge.module.css';

type StatusBadgeProps = {
  status: TransactionStatus;
  size?: 'small' | 'large';
};

const statusClasses: Record<TransactionStatus, string> = {
  COMPLETED: styles.completed,
  CANCELLED: styles.cancelled,
  FAILED: styles.failed,
  PAID: styles.paid,
  RECEIVED: styles.received,
  REFUNDED: styles.refunded,
  REVERSED: styles.reversed,
};

export function StatusBadge({ status, size = 'small' }: StatusBadgeProps) {
  const classNames = [styles.badge, statusClasses[status]];
  if (size === 'large') classNames.push(styles.large);

  return <span className={classNames.join(' ')}>{getStatusLabel(status)}</span>;
}
