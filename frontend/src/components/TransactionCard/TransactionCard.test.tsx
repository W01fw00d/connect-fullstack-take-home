import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

    expect(onClick).toHaveBeenCalledWith(
      transaction,
      screen.getByRole('button'),
    );
  });

  it.each([
    ['Enter', '{Enter}'],
    ['Space', ' '],
  ] as const)(
    'opens the selected transaction with the %s key',
    async (_keyName, key) => {
      const transaction = createTransaction({
        reference: 'REF-42',
        amount: 25.5,
      });
      const onClick = vi.fn();
      const user = userEvent.setup();

      render(<TransactionCard transaction={transaction} onClick={onClick} />);

      const control = screen.getByRole('button', {
        name: 'Open appointment transaction REF-42, amount €25.50, status Completed',
      });

      await user.tab();
      expect(control).toHaveFocus();
      await user.keyboard(key);

      expect(onClick).toHaveBeenCalledWith(transaction, control);
    },
  );

  it('prevents keyboard and mouse activation when the transaction is disabled', async () => {
    const transaction = createTransaction();
    const onClick = vi.fn();
    const user = userEvent.setup();

    render(
      <TransactionCard
        transaction={transaction}
        onClick={onClick}
        isDisabled
      />,
    );

    const control = screen.getByRole('button', {
      name: 'Open appointment transaction REF-1, amount €10.00, status Completed',
    });

    expect(control).toBeDisabled();
    await user.tab();
    expect(control).not.toHaveFocus();
    await user.click(control);

    expect(onClick).not.toHaveBeenCalled();
  });
});
