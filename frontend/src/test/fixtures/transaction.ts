import type { TransactionEntry } from '../../types/transaction';

export function createTransaction(
  overrides: Partial<TransactionEntry> = {},
): TransactionEntry {
  return {
    id: 'tx-1',
    type: 'ORDER',
    referenceId: 'ref-1',
    reference: 'REF-1',
    description: 'Test transaction',
    amount: 10,
    netAmount: 10,
    feeAmount: 0,
    status: 'COMPLETED',
    fulfilmentDate: '2026-12-03',
    dailyClosingBalance: 10,
    ...overrides,
  };
}
