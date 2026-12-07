import { useEffect, useId, useRef, type RefObject } from 'react';
import type { TransactionEntry } from '../../types/transaction';
import { formatCurrency } from '../BalanceOverview/balanceUtils';
import {
  getTransactionDisplay,
  getStatusLabel,
  getStatusClass,
} from '../TransactionCard/transactionCardUtils';
import {
  formatCommissionPercent,
  formatPaymentMethod,
} from './TransactionDetailsUtils';
import { DetailRow } from './DetailRow';
import styles from './TransactionDetails.module.css';

type TransactionDetailsProps = {
  transaction: TransactionEntry;
  opener: HTMLButtonElement;
  fallbackFocusRef: RefObject<HTMLButtonElement>;
  onClose: () => void;
};

export function TransactionDetails({
  transaction,
  opener,
  fallbackFocusRef,
  onClose,
}: TransactionDetailsProps) {
  const display = getTransactionDisplay(transaction.type, transaction.status);
  const statusClass = getStatusClass(transaction.status);
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const closeDialog = () => {
    const dialog = dialogRef.current;
    if (dialog?.open) dialog.close();
    onClose();
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      if (opener.isConnected && !opener.matches(':disabled')) {
        opener.focus();
      } else {
        fallbackFocusRef.current?.focus();
      }
    };
  }, [opener, fallbackFocusRef]);

  return (
    <dialog
      ref={dialogRef}
      className={styles.overlay}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        closeDialog();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) closeDialog();
      }}
    >
      <div className={styles.panel}>
        <div className={styles.header}>
          <h2 className={styles.title} id={titleId}>
            Transaction Details
          </h2>
          <button
            type="button"
            className={styles.closeBtn}
            aria-label="Close transaction details"
            onClick={closeDialog}
          >
            &times;
          </button>
        </div>

        <div className={styles.body}>
          <div className={styles.hero}>
            <span className={styles.heroIcon}>{display.icon}</span>
            <span className={styles.heroLabel}>{display.label}</span>
            <span className={`${styles.heroBadge} ${styles[statusClass]}`}>
              {getStatusLabel(transaction.status)}
            </span>
          </div>

          <div className={styles.amount}>
            {formatCurrency(transaction.amount)}
          </div>

          <div className={styles.rows}>
            {transaction.reference && (
              <DetailRow label="Reference" value={transaction.reference} />
            )}
            <DetailRow label="Description" value={transaction.description} />
            <DetailRow label="Date" value={transaction.fulfilmentDate} />
            <DetailRow
              label="Net Amount"
              value={formatCurrency(transaction.netAmount)}
            />

            {transaction.paymentMethod && (
              <DetailRow
                label="Payment Method"
                value={formatPaymentMethod(transaction.paymentMethod)}
              />
            )}

            {transaction.type === 'ORDER' && transaction.feeAmount > 0 && (
              <DetailRow
                label="Commission"
                value={`${formatCurrency(transaction.feeAmount)} (${formatCommissionPercent(transaction.feeAmount, transaction.amount)})`}
              />
            )}

            {transaction.type === 'ORDER' && (
              <DetailRow
                label="New Customer"
                value={transaction.newCustomer ? 'Yes' : 'No'}
              />
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
}
