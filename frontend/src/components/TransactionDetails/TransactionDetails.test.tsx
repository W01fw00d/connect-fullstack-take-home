import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createTransaction } from '../../test/fixtures/transaction';
import { TransactionDetails } from './TransactionDetails';

describe('TransactionDetails', () => {
  it('shows transaction details and closes from the close control', () => {
    const onClose = vi.fn();
    const transaction = createTransaction({
      reference: 'Appointment reference',
      description: 'Appointment description',
      netAmount: 35.7,
    });

    render(<TransactionDetails transaction={transaction} onClose={onClose} />);

    expect(screen.getByText('Transaction Details')).toBeInTheDocument();
    expect(screen.getByText('Appointment reference')).toBeInTheDocument();
    expect(screen.getByText('Net Amount')).toBeInTheDocument();
    fireEvent.click(screen.getByText('×'));

    expect(onClose).toHaveBeenCalledOnce();
  });

  it('closes transaction details when Escape is pressed', () => {
    const onClose = vi.fn();

    render(
      <TransactionDetails
        transaction={createTransaction()}
        onClose={onClose}
      />,
    );
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onClose).toHaveBeenCalledOnce();
  });
});
