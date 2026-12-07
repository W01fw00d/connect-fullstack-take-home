import type { TransactionStatus } from '../../../types/transaction';

export function getStatusLabel(status: TransactionStatus): string {
  const labels: Record<TransactionStatus, string> = {
    COMPLETED: 'Completed',
    CANCELLED: 'Cancelled',
    FAILED: 'Failed',
    PAID: 'Paid',
    RECEIVED: 'Received',
    REFUNDED: 'Refunded',
    REVERSED: 'Reversed',
  };
  return labels[status];
}
