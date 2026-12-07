import { useEffect, useId, useRef } from 'react';
import type { TransactionEntry } from '../../types/transaction';
import { formatCurrency } from '../BalanceOverview/balanceUtils';
import {
  getTransactionDisplay,
  getStatusLabel,
  getStatusClass,
} from '../TransactionCard/transactionCardUtils';
import styles from './TransactionDetails.module.css';

type TransactionDetailsProps = {
  transaction: TransactionEntry;
  onClose: () => void;
};

export function TransactionDetails({
  transaction,
  onClose,
}: TransactionDetailsProps) {
  const display = getTransactionDisplay(transaction.type, transaction.status);
  const statusClass = getStatusClass(transaction.status);
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previousActiveElement = document.activeElement;
    const dialog = dialogRef.current;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !dialog) return;

      const focusableElements = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], area[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), iframe, object, embed, [contenteditable="true"], [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.tabIndex >= 0);
      const firstFocusable = focusableElements[0];
      const lastFocusable = focusableElements[focusableElements.length - 1];

      if (!firstFocusable) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      if (!dialog.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? lastFocusable : firstFocusable).focus();
      } else if (event.shiftKey && document.activeElement === firstFocusable) {
        event.preventDefault();
        lastFocusable.focus();
      } else if (!event.shiftKey && document.activeElement === lastFocusable) {
        event.preventDefault();
        firstFocusable.focus();
      }
    };

    const handleFocusIn = (event: FocusEvent) => {
      if (
        dialog &&
        event.target instanceof Node &&
        !dialog.contains(event.target)
      ) {
        closeButtonRef.current?.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('focusin', handleFocusIn);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('focusin', handleFocusIn);
      if (
        previousActiveElement instanceof HTMLElement &&
        previousActiveElement.isConnected
      ) {
        previousActiveElement.focus();
      }
    };
  }, [onClose]);

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        ref={dialogRef}
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.header}>
          <h2 className={styles.title} id={titleId}>
            Transaction Details
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            className={styles.closeBtn}
            aria-label="Close transaction details"
            onClick={onClose}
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
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className={styles.row}>
      <span className={styles.rowLabel}>{label}</span>
      <span className={styles.rowValue}>{value}</span>
    </div>
  );
}

function formatPaymentMethod(method: string): string {
  return method.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatCommissionPercent(fee: number, gross: number): string {
  if (gross === 0) return '0%';
  const pct = (fee / gross) * 100;
  return `${pct % 1 === 0 ? pct.toFixed(0) : pct.toFixed(1)}%`;
}
