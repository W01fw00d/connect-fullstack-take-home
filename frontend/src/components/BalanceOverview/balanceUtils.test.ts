import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  TransactionEntry,
  TransactionStatus,
  TransactionType,
} from '../../types/transaction';
import {
  computeClosingBalances,
  formatCurrency,
  formatDate,
  getBalanceFilterItems,
  getDateGroupTotal,
  groupTransactionsByDate,
} from './balanceUtils';

function transaction(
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
    ...overrides,
  };
}

describe('balance utilities', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  describe('groupTransactionsByDate', () => {
    it('groups exact dates, preserves same-date order, and leaves input unchanged', () => {
      const first = transaction({ id: 'first', fulfilmentDate: '2026-12-03' });
      const second = transaction({
        id: 'second',
        fulfilmentDate: '2026-12-02',
      });
      const third = transaction({ id: 'third', fulfilmentDate: '2026-12-03' });
      const input = [first, second, third];
      const before = input.map((entry) => ({ ...entry }));
      const groups = groupTransactionsByDate(input);

      expect(Array.from(groups.keys())).toEqual(['2026-12-03', '2026-12-02']);
      expect(groups.get('2026-12-03')).toEqual([first, third]);
      expect(groups.get('2026-12-02')).toEqual([second]);
      expect(input).toEqual(before);
    });

    it('returns no groups for empty input', () => {
      expect(groupTransactionsByDate([]).size).toBe(0);
    });
  });

  describe('getDateGroupTotal', () => {
    it('applies the balance impact for each transaction type and status', () => {
      const cases: Array<{
        type: TransactionType;
        status: TransactionStatus;
        netAmount: number;
        expected: number;
      }> = [
        {
          type: 'ORDER',
          status: 'COMPLETED',
          netAmount: 12.34,
          expected: 12.34,
        },
        { type: 'OTHER', status: 'RECEIVED', netAmount: 8.5, expected: 8.5 },
        { type: 'PAYIN', status: 'PAID', netAmount: 20, expected: -20 },
        { type: 'PAYOUT', status: 'PAID', netAmount: 30, expected: -30 },
        { type: 'PAYOUT', status: 'FAILED', netAmount: 30, expected: 0 },
      ];

      for (const testCase of cases) {
        expect(
          getDateGroupTotal([
            transaction({
              type: testCase.type,
              status: testCase.status,
              netAmount: testCase.netAmount,
            }),
          ]),
        ).toBeCloseTo(testCase.expected, 2);
      }
    });

    it('returns zero for an empty group', () => {
      expect(getDateGroupTotal([])).toBe(0);
    });
  });

  describe('computeClosingBalances', () => {
    it('accumulates oldest to newest', () => {
      const newest = transaction({
        id: 'newest',
        fulfilmentDate: '2026-12-03',
        netAmount: 0.3,
      });
      const oldest = transaction({
        id: 'oldest',
        fulfilmentDate: '2026-12-01',
        netAmount: 0.1,
      });
      const middlePayout = transaction({
        id: 'middle',
        fulfilmentDate: '2026-12-02',
        type: 'PAYOUT',
        status: 'PAID',
        netAmount: 0.2,
      });
      const grouped = new Map([
        ['2026-12-03', [newest]],
        ['2026-12-02', [middlePayout]],
        ['2026-12-01', [oldest]],
      ]);
      const beforeKeys = Array.from(grouped.keys());
      const beforeGroups = new Map(
        Array.from(grouped, ([date, entries]) => [date, [...entries]]),
      );

      const balances = computeClosingBalances(grouped);

      expect(Array.from(balances.keys())).toEqual([
        '2026-12-01',
        '2026-12-02',
        '2026-12-03',
      ]);
      expect(balances.get('2026-12-01')).toBeCloseTo(0.1, 2);
      expect(balances.get('2026-12-02')).toBeCloseTo(-0.1, 2);
      expect(balances.get('2026-12-03')).toBeCloseTo(0.2, 2);
      expect(Array.from(grouped.keys())).toEqual(beforeKeys);
      expect(Array.from(beforeGroups.keys())).toEqual(
        Array.from(grouped.keys()),
      );
      for (const [date, entries] of beforeGroups) {
        expect(grouped.get(date)).toEqual(entries);
      }
    });

    it('includes same-day totals before setting a closing balance', () => {
      const grouped = new Map([
        ['2026-12-02', [transaction({ netAmount: 5 })]],
        [
          '2026-12-01',
          [
            transaction({ id: 'one', netAmount: 1 }),
            transaction({ id: 'two', netAmount: 2 }),
          ],
        ],
      ]);

      const balances = computeClosingBalances(grouped);

      expect(balances.get('2026-12-01')).toBeCloseTo(3, 2);
      expect(balances.get('2026-12-02')).toBeCloseTo(8, 2);
    });

    it('returns an empty map for empty input', () => {
      expect(computeClosingBalances(new Map()).size).toBe(0);
    });
  });

  describe('getBalanceFilterItems', () => {
    it('returns the exact filter labels and values in display order', () => {
      expect(getBalanceFilterItems()).toEqual([
        { label: 'All', value: 'all' },
        { label: 'Sales', value: 'sales' },
        { label: 'Balance Payments', value: 'balance_payments' },
        { label: 'Payouts', value: 'payouts' },
        { label: 'Other', value: 'other' },
      ]);
    });
  });

  describe('formatCurrency', () => {
    it('formats zero, positive, negative, and thousands values as euros', () => {
      expect(formatCurrency(0)).toBe('€0.00');
      expect(formatCurrency(12.34)).toBe('€12.34');
      expect(formatCurrency(-12.34)).toBe('-€12.34');
      expect(formatCurrency(1234)).toBe('€1,234.00');
    });
  });

  describe('formatDate', () => {
    it('formats Today and Yesterday deterministically', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-12-05T12:00:00'));

      expect(formatDate('2026-12-05')).toBe('Today');
      expect(formatDate('2026-12-04')).toBe('Yesterday');
    });

    it('formats an ordinary date deterministically', () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-12-05T12:00:00'));

      expect(formatDate('2026-01-02')).toBe('Fri, 2 Jan 2026');
    });
  });
});
