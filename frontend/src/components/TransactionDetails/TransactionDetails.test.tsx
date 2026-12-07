import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createTransaction } from '../../test/fixtures/transaction';
import { TransactionDetails } from './TransactionDetails';

describe('TransactionDetails', () => {
  it('shows transaction details and closes from the close control', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const transaction = createTransaction({
      reference: 'Appointment reference',
      description: 'Appointment description',
      netAmount: 35.7,
    });

    render(
      <TransactionDetails
        transaction={transaction}
        opener={document.createElement('button')}
        fallbackFocusRef={{ current: null }}
        onClose={onClose}
      />,
    );

    expect(screen.getByText('Transaction Details')).toBeInTheDocument();
    expect(screen.getByText('Appointment reference')).toBeInTheDocument();
    expect(screen.getByText('Net Amount')).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Close transaction details' }),
    );

    expect(onClose).toHaveBeenCalledOnce();
  });

  it('closes transaction details when the native dialog is cancelled', () => {
    const onClose = vi.fn();

    render(
      <TransactionDetails
        transaction={createTransaction()}
        opener={document.createElement('button')}
        fallbackFocusRef={{ current: null }}
        onClose={onClose}
      />,
    );
    fireEvent(
      screen.getByRole('dialog', { name: 'Transaction Details' }),
      new Event('cancel', { bubbles: true, cancelable: true }),
    );

    expect(onClose).toHaveBeenCalledOnce();
  });
});
