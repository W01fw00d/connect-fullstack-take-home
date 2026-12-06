import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTransaction } from '../../test/fixtures/transaction';
import {
  formatCurrency,
  formatDate,
  getBalanceFilterItems,
  groupTransactionsByDate,
} from './balanceUtils';

describe('balance utilities', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  describe('groupTransactionsByDate', () => {
    it('groups exact dates, preserves same-date order, and leaves input unchanged', () => {
      const first = createTransaction({
        id: 'first',
        fulfilmentDate: '2026-12-03',
      });
      const second = createTransaction({
        id: 'second',
        fulfilmentDate: '2026-12-02',
      });
      const third = createTransaction({
        id: 'third',
        fulfilmentDate: '2026-12-03',
      });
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
