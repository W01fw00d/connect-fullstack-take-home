import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createTransaction } from '../../test/fixtures/transaction';
import { TransactionCard } from './TransactionCard';

describe('TransactionCard', () => {
  it.each([
    ['ORDER', 'COMPLETED', 'Appointment', 'Completed'],
    ['PAYOUT', 'PAID', 'Payout', 'Paid'],
    ['PAYOUT', 'FAILED', 'Payout', 'Failed'],
    ['PAYIN', 'RECEIVED', 'Paid invoice', 'Received'],
    ['OTHER', 'REVERSED', 'Other', 'Reversed'],
    ['ORDER', 'CANCELLED', 'Cancellation', 'Cancelled'],
    ['PAYOUT', 'REFUNDED', 'Refund', 'Refunded'],
  ] as const)(
    'displays %s transaction %s as %s with %s status',
    (type, status, label, statusLabel) => {
      const transaction = createTransaction({
        type,
        status,
        reference: `${label} reference`,
      });

      render(<TransactionCard transaction={transaction} onClick={vi.fn()} />);

      expect(screen.getByText(label)).toBeInTheDocument();
      expect(screen.getByText(statusLabel)).toBeInTheDocument();
    },
  );

  it('reports the clicked transaction through the card callback', () => {
    const transaction = createTransaction();
    const onClick = vi.fn();

    render(<TransactionCard transaction={transaction} onClick={onClick} />);
    fireEvent.click(screen.getByText('REF-1'));

    expect(onClick).toHaveBeenCalledWith(transaction);
  });
});
